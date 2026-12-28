import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import {
  calcularEdad,
  MAYORIA_DE_EDAD,
  TEXTOS_CONSENTIMIENTO_CREADOR,
  type CodigoError,
  type MiEstudio,
  type SolicitudCreador,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { Eventos } from '../comun/eventos.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { huella, SECRETO } from '../config/secreto.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { CuentasService } from '../cuentas/cuentas.service.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { TEXTOS_CORREOS } from '../cuentas/textos-correos.js';
import { codigosFundador } from './tablas.js';

const INTENTOS: Regla = { maximo: 10, minutos: 60 };
const DIAS_CODIGO = 60;
/** Sin letras ni números que se confundan al dictarlos (0/O, 1/I/L). */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

@Injectable()
export class CreadoresService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(SECRETO) private readonly secreto: string,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly perfiles: PerfilService,
    private readonly cuentas: CuentasService,
    private readonly directorio: DirectorioService,
    private readonly limites: Limites,
    private readonly eventos: Eventos,
  ) {}

  private huellaDe(codigo: string): string {
    return huella(
      this.secreto,
      'codigo-fundador',
      codigo.toUpperCase().replaceAll('-', ''),
    );
  }

  /** Convierte una cuenta de oyente en cuenta de creador. */
  async solicitar(
    sesion: Sesion,
    datos: SolicitudCreador,
    ip: string,
    peticion: Request,
    respuesta: Response,
  ): Promise<MiEstudio> {
    if (calcularEdad(sesion.fechaNacimiento) < MAYORIA_DE_EDAD)
      throw new ForbiddenException(
        'Por ahora, las cuentas de creador son para mayores de 18 años.',
      );
    if (sesion.rol !== 'fan')
      throw new ConflictException('Esta cuenta ya no es de oyente.');
    // También frena a quien pruebe códigos al azar.
    await this.limites.exigir('ser-creador', sesion.usuarioId, INTENTOS);
    await this.cuentas.exigirDireccionLibre(datos.direccion, sesion.usuarioId);

    const perfil = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      if (datos.codigo) {
        // Se gasta en la misma instrucción que lo comprueba: no sirve para dos personas.
        const [usado] = await tx
          .update(codigosFundador)
          .set({ usadoEn: new Date(), usadoPor: sesion.usuarioId })
          .where(
            and(
              eq(codigosFundador.huella, this.huellaDe(datos.codigo)),
              isNull(codigosFundador.usadoEn),
              gt(codigosFundador.venceEn, new Date()),
            ),
          )
          .returning({ id: codigosFundador.id });
        if (!usado)
          throw new BadRequestException({
            message: 'Ese código no existe, ya se usó o venció.',
            codigo: 'codigo-invalido' satisfies CodigoError,
          });
      }
      await this.cuentas.hacerCreador(tx, sesion.usuarioId, {
        version: datos.versionConsentimiento,
        textos: {
          ...TEXTOS_CONSENTIMIENTO_CREADOR[datos.versionConsentimiento],
        },
        ip,
      });
      return this.perfiles.crear(
        tx,
        sesion.usuarioId,
        datos,
        datos.codigo !== undefined,
      );
    });
    // Cambió el rol: cookie nueva y las demás sesiones se cierran.
    await this.cuentas.rotarSesion(peticion, respuesta);
    return this.perfiles.resumenEstudio(perfil);
  }

  // --- Para el panel de moderación y el comando del computador ---

  /** El código solo se ve aquí: en la base queda su huella. */
  async crearCodigo(nota: string): Promise<string> {
    const grupo = () =>
      Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join(
        '',
      );
    const codigo = [grupo(), grupo(), grupo()].join('-');
    await this.db.insert(codigosFundador).values({
      huella: this.huellaDe(codigo),
      nota,
      venceEn: new Date(Date.now() + DIAS_CODIGO * 24 * 60 * 60_000),
    });
    return codigo;
  }

  codigos() {
    return this.db
      .select({
        id: codigosFundador.id,
        usadoPor: codigosFundador.usadoPor,
        nota: codigosFundador.nota,
        creado: codigosFundador.creado,
        venceEn: codigosFundador.venceEn,
        usadoEn: codigosFundador.usadoEn,
      })
      .from(codigosFundador)
      .orderBy(asc(codigosFundador.creado));
  }

  /** false si no existe ese perfil. */
  async verificar(slug: string): Promise<boolean> {
    const antes = (await this.perfiles.pendientes()).some(
      (a) => a.slug === slug,
    );
    const a = await this.perfiles.verificar(slug, 'verificado');
    if (!a) return false;
    if (antes && a.usuarioId) {
      await this.eventos.emitir('creador.verificado', {
        usuarioId: a.usuarioId,
        artistaId: a.id,
      });
      const correo = await this.directorio.correo(a.usuarioId);
      if (correo)
        await this.correos.enviar(this.textos.creadorVerificado(correo));
    }
    return true;
  }

  async rechazar(slug: string, explicacion?: string): Promise<boolean> {
    const a = await this.perfiles.verificar(slug, 'rechazado');
    const correo =
      a?.usuarioId && explicacion
        ? await this.directorio.correoParaAvisar(a.usuarioId)
        : null;
    if (correo)
      await this.correos.enviar(
        this.textos.creadorRechazado(correo, explicacion!),
      );
    return a !== null;
  }
}
