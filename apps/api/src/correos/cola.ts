import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { eq, inArray, lte, sql } from 'drizzle-orm';
import type { BaseDatos } from '../base-datos/base-datos.js';
import type { ReporteErrores } from '../errores/reporte.js';
import { CorreoRechazado, type Correo } from './correos.js';
import { RONDA_MS, siguiente } from '../comun/actividad.js';
import { correosPendientes } from './tablas.js';

const MINUTO = 60_000;
/** Cuánto se espera después de cada intento fallido; el último valor se repite. */
const ESPERAS = [1, 5, 15, 60, 180].map((m) => m * MINUTO);
const RENDIRSE_A_LAS = 48 * 60 * MINUTO;
/** Mientras una instancia envía, las demás no tocan el correo durante este tiempo. */
const RESERVA = 5 * MINUTO;
const POR_TANDA = 5;
/** Si la base no responde, cuánto se espera para volver a mirar. */
const SI_FALLA = MINUTO;
const LUGAR = { metodo: 'TAREA', ruta: 'correos' };

type Servicio = { enviar(correo: Correo, clave: string): Promise<void> };

/**
 * Guarda cada correo en la base antes de enviarlo. Si el servicio de correo está caído,
 * nadie pierde su enlace (por ejemplo, el del acudiente para revocar) ni ve un error por
 * algo que sí se guardó, y la respuesta no tarda más cuando el correo existe.
 */
export class ColaCorreos implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly llave: Buffer;
  private reloj?: NodeJS.Timeout;
  private enCurso?: Promise<void>;
  private otraVuelta = false;
  private cerrada = false;

  constructor(
    private readonly db: BaseDatos,
    secreto: string,
    private readonly servicio: Servicio,
    private readonly reporte: ReporteErrores,
  ) {
    this.llave = createHmac('sha256', secreto).update('cola-correos').digest();
  }

  async enviar(correo: Correo): Promise<void> {
    const id = randomUUID();
    const ahora = new Date();
    await this.db.insert(correosPendientes).values({
      id,
      contenido: this.cifrar(id, correo),
      proximoIntento: ahora,
      creado: ahora,
    });
    this.despertar();
  }

  onApplicationBootstrap(): void {
    this.despertar();
  }

  /** Antes de que se cierre la base. Lo que falte se envía al volver a arrancar. */
  async onModuleDestroy(): Promise<void> {
    this.cerrada = true;
    clearTimeout(this.reloj);
    await this.enCurso;
  }

  private despertar(): void {
    if (this.cerrada) return;
    if (this.enCurso) {
      this.otraVuelta = true;
      return;
    }
    clearTimeout(this.reloj);
    this.enCurso = this.procesar()
      .then(() => this.proximoTurno())
      .catch((e: unknown) => {
        this.reporte.capturar(e, LUGAR);
        return Date.now() + SI_FALLA;
      })
      .then((cuando) => {
        this.enCurso = undefined;
        if (this.cerrada) return;
        if (this.otraVuelta) {
          this.otraVuelta = false;
          return this.despertar();
        }
        this.reloj = setTimeout(
          () => this.despertar(),
          Math.max(1000, cuando - Date.now()),
        );
        this.reloj.unref();
      });
  }

  /** Cuándo toca reintentar. Sin correos pendientes, la base puede dormir. */
  private async proximoTurno(): Promise<number> {
    const [fila] = await this.db
      .select({ cuando: correosPendientes.proximoIntento })
      .from(correosPendientes)
      .orderBy(correosPendientes.proximoIntento)
      .limit(1);
    return Math.min(fila?.cuando.getTime() ?? Infinity, siguiente(RONDA_MS));
  }

  /** Envía todo lo que ya toca. */
  async procesar(ahora = new Date()): Promise<void> {
    while (!this.cerrada) {
      const tanda = await this.reservar(ahora);
      if (tanda.length === 0) return;
      for (const fila of tanda) {
        if (this.cerrada) return;
        await this.intentar(fila, ahora);
      }
    }
  }

  /** Una sola instrucción: dos instancias nunca se llevan el mismo correo. */
  private reservar(ahora: Date) {
    const listos = this.db
      .select({ id: correosPendientes.id })
      .from(correosPendientes)
      .where(lte(correosPendientes.proximoIntento, ahora))
      .orderBy(correosPendientes.proximoIntento)
      .limit(POR_TANDA)
      .for('update', { skipLocked: true });
    return this.db
      .update(correosPendientes)
      .set({
        intentos: sql`${correosPendientes.intentos} + 1`,
        proximoIntento: new Date(ahora.getTime() + RESERVA),
      })
      .where(inArray(correosPendientes.id, listos))
      .returning();
  }

  private async intentar(
    fila: typeof correosPendientes.$inferSelect,
    ahora: Date,
  ): Promise<void> {
    const este = eq(correosPendientes.id, fila.id);
    let correo: Correo;
    try {
      correo = this.descifrar(fila.id, fila.contenido);
    } catch (e) {
      // Cambió SECRETO_SESIONES: ya no se puede leer.
      this.reporte.capturar(e, LUGAR);
      await this.db.delete(correosPendientes).where(este);
      return;
    }
    try {
      // El id como clave: si se envió pero no alcanzó a borrarse, no llega dos veces.
      await this.servicio.enviar(correo, fila.id);
    } catch (e) {
      const seRinde =
        e instanceof CorreoRechazado ||
        ahora.getTime() - fila.creado.getTime() >= RENDIRSE_A_LAS;
      // Un tropiezo suelto no avisa; al tercero, algo pasa con el servicio.
      if (seRinde || fila.intentos === 3) this.reporte.capturar(e, LUGAR);
      if (!seRinde) {
        const espera = ESPERAS[Math.min(fila.intentos, ESPERAS.length) - 1]!;
        await this.db
          .update(correosPendientes)
          .set({ proximoIntento: new Date(ahora.getTime() + espera) })
          .where(este);
        return;
      }
    }
    await this.db.delete(correosPendientes).where(este);
  }

  /** AES-256-GCM: quien lea la base no ve direcciones ni enlaces, ni puede cambiarlos. */
  private cifrar(id: string, correo: Correo): string {
    const iv = randomBytes(12);
    const cifrador = createCipheriv('aes-256-gcm', this.llave, iv);
    cifrador.setAAD(Buffer.from(id));
    const texto = Buffer.concat([
      cifrador.update(JSON.stringify(correo), 'utf8'),
      cifrador.final(),
    ]);
    return Buffer.concat([iv, cifrador.getAuthTag(), texto]).toString('base64');
  }

  private descifrar(id: string, contenido: string): Correo {
    const datos = Buffer.from(contenido, 'base64');
    const descifrador = createDecipheriv(
      'aes-256-gcm',
      this.llave,
      datos.subarray(0, 12),
      { authTagLength: 16 },
    );
    descifrador.setAAD(Buffer.from(id));
    descifrador.setAuthTag(datos.subarray(12, 28));
    const texto = Buffer.concat([
      descifrador.update(datos.subarray(28)),
      descifrador.final(),
    ]);
    return JSON.parse(texto.toString('utf8')) as Correo;
  }
}
