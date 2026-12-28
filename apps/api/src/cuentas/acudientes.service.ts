import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import {
  calcularEdad,
  TEXTOS_CONSENTIMIENTO_ACUDIENTE,
  VERSION_CONSENTIMIENTO_ACUDIENTE,
  type CodigoError,
  type DatosAcudiente,
  type RespuestaAcudiente,
  type SolicitudAcudiente,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { ipDe } from './autenticacion.js';
import { acudientes, consentimientos, sesiones, usuarios } from './tablas.js';
import { TEXTOS_CORREOS } from './textos-correos.js';

const DIA_MS = 24 * 60 * 60 * 1000;
export const DIAS_ENLACE = 7;
/** Días que se guarda la cuenta de un menor sin autorización antes de borrarla. */
export const DIAS_ANTES_DE_BORRAR = 30;

const enDias = (dias: number) => new Date(Date.now() + dias * DIA_MS);

const REGLA_ENLACES: Regla = { maximo: 30, minutos: 15 };
const REGLA_SOLICITUDES: Regla = { maximo: 5, minutos: 24 * 60 };
/** Entre todas las cuentas: nadie puede llenar de solicitudes a un mismo correo. */
const REGLA_DESTINO: Regla = { maximo: 5, minutos: 24 * 60 };

const ENLACE_INVALIDO = {
  message: 'Este enlace ya se usó o venció.',
  codigo: 'enlace-invalido' satisfies CodigoError,
};
const NO_ESPERA_PERMISO = 'Tu cuenta no está esperando un permiso.';

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('base64url');

/** 256 bits al azar. Se guarda solo el hash; el enlace viaja una vez, por correo. */
function nuevoToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

type Transaccion = Parameters<Parameters<BaseDatos['transaction']>[0]>[0];
type Solicitante = Pick<
  Sesion,
  'usuarioId' | 'nombreUsuario' | 'correo' | 'estado'
>;
type Accion = 'responder' | 'revocar';

/** Autorización de cuentas de 14 a 17 años (Ley 1581 de 2012). */
@Injectable()
export class AcudientesService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly limites: Limites,
  ) {}

  /**
   * Guarda (o reemplaza) la solicitud con un enlace nuevo; el anterior deja de servir.
   * Devuelve la función que envía el correo, para llamarla cuando la transacción termine.
   */
  async prepararSolicitud(
    tx: Transaccion,
    menor: { id: string; nombreUsuario: string },
    datos: DatosAcudiente,
  ): Promise<() => Promise<void>> {
    const { token, hash } = nuevoToken();
    const solicitud = {
      ...datos,
      estado: 'pendiente' as const,
      tokenHash: hash,
      tokenAccion: 'responder' as const,
      tokenVenceEn: enDias(DIAS_ENLACE),
    };
    await tx
      .insert(acudientes)
      .values({ usuarioId: menor.id, ...solicitud })
      .onConflictDoUpdate({ target: acudientes.usuarioId, set: solicitud });
    await tx
      .update(usuarios)
      .set({ borrarEn: enDias(DIAS_ENLACE + DIAS_ANTES_DE_BORRAR) })
      .where(eq(usuarios.id, menor.id));
    return async () => {
      const puede = await this.limites.consumir(
        'acudiente-destino',
        datos.correo,
        REGLA_DESTINO,
      );
      if (!puede) return;
      await this.correos.enviar(
        this.textos.pedirAutorizacion(
          datos.correo,
          datos.nombre,
          menor.nombreUsuario,
          token,
        ),
      );
    };
  }

  // --- Lo que hace el menor con su cuenta pendiente ---

  async reenviar(sesion: Solicitante): Promise<void> {
    const [actual] = await this.db
      .select({
        nombre: acudientes.nombre,
        correo: acudientes.correo,
        parentesco: acudientes.parentesco,
      })
      .from(acudientes)
      .where(eq(acudientes.usuarioId, sesion.usuarioId));
    if (!actual) throw new ConflictException(NO_ESPERA_PERMISO);
    await this.cambiarSolicitud(sesion, actual);
  }

  /** Vuelve a pedir el permiso, al mismo acudiente o a otro. Solo si nadie ha respondido. */
  async cambiarSolicitud(
    sesion: Solicitante,
    datos: DatosAcudiente,
  ): Promise<void> {
    // Si el acudiente dijo que no, el menor no puede insistir ni buscar otro.
    if (sesion.estado !== 'pendiente')
      throw new ConflictException(NO_ESPERA_PERMISO);
    if (datos.correo === sesion.correo)
      throw new BadRequestException(
        'El correo de tu acudiente debe ser distinto al tuyo.',
      );
    await this.limites.exigir(
      'acudiente-solicitud',
      sesion.usuarioId,
      REGLA_SOLICITUDES,
    );
    const enviar = await this.db.transaction(async (tx) => {
      // Se comprueba otra vez con la fila bloqueada: pudo responder hace un instante.
      const [usuario] = await tx
        .select({ estado: usuarios.estado })
        .from(usuarios)
        .where(eq(usuarios.id, sesion.usuarioId))
        .for('update');
      if (usuario?.estado !== 'pendiente')
        throw new ConflictException(NO_ESPERA_PERMISO);
      return this.prepararSolicitud(
        tx,
        { id: sesion.usuarioId, nombreUsuario: sesion.nombreUsuario },
        datos,
      );
    });
    await enviar();
  }

  // --- Lo que hace el acudiente desde su enlace, sin cuenta ---

  async consultar(
    token: string,
    peticion: Request,
  ): Promise<SolicitudAcudiente> {
    await this.limites.exigir(
      'enlace-acudiente',
      ipDe(peticion),
      REGLA_ENLACES,
    );
    const [fila] = await this.db
      .select({ a: acudientes, u: usuarios })
      .from(acudientes)
      .innerJoin(usuarios, eq(usuarios.id, acudientes.usuarioId))
      .where(this.enlaceVigente(token));
    if (!fila?.a.tokenAccion) throw new BadRequestException(ENLACE_INVALIDO);
    const { a, u } = fila;
    return {
      accion: fila.a.tokenAccion,
      nombreAcudiente: a.nombre,
      parentesco: a.parentesco,
      menor: {
        nombreUsuario: u.name,
        correo: u.email,
        edad: calcularEdad(u.fechaNacimiento),
      },
    };
  }

  async responder(
    respuesta: RespuestaAcudiente,
    peticion: Request,
  ): Promise<void> {
    if (respuesta.decision === 'negar') {
      await this.retirar(respuesta.token, 'responder', peticion);
      return;
    }
    const version = respuesta.versionConsentimiento;
    const { a, u, token } = await this.resolver(
      respuesta.token,
      'responder',
      peticion,
      {
        acudiente: 'autorizada',
        cuenta: { estado: 'activa', borrarEn: null },
        prueba: {
          tipo: 'acudiente-autoriza',
          version,
          textos: { ...TEXTOS_CONSENTIMIENTO_ACUDIENTE[version] },
        },
      },
    );
    await this.correos.enviar(
      this.textos.autorizacionConfirmada(a.correo, u.name, token),
    );
    await this.correos.enviar(this.textos.menorAutorizado(u.email));
  }

  async revocar(token: string, peticion: Request): Promise<void> {
    await this.retirar(token, 'revocar', peticion);
  }

  /** Negar o revocar: la cuenta se bloquea, se cierran sus sesiones y se borra en 30 días. */
  private async retirar(
    tokenRecibido: string,
    accion: Accion,
    peticion: Request,
  ): Promise<void> {
    const negar = accion === 'responder';
    const { a, u, token } = await this.resolver(
      tokenRecibido,
      accion,
      peticion,
      {
        acudiente: negar ? 'negada' : 'revocada',
        cuenta: { estado: 'bloqueada', borrarEn: enDias(DIAS_ANTES_DE_BORRAR) },
        prueba: {
          tipo: negar ? 'acudiente-niega' : 'acudiente-revoca',
          version: VERSION_CONSENTIMIENTO_ACUDIENTE,
          textos: {},
        },
      },
    );
    await this.correos.enviar(
      this.textos.autorizacionRetirada(
        a.correo,
        u.name,
        token,
        negar ? 'negaste' : 'revocaste',
      ),
    );
  }

  private enlaceVigente(token: string) {
    return and(
      eq(acudientes.tokenHash, hashToken(token)),
      or(
        isNull(acudientes.tokenVenceEn),
        gt(acudientes.tokenVenceEn, new Date()),
      ),
    );
  }

  /** Gasta el enlace, cambia la cuenta, guarda la prueba y crea el enlace siguiente. */
  private async resolver(
    tokenRecibido: string,
    accion: Accion,
    peticion: Request,
    cambio: {
      acudiente: 'autorizada' | 'negada' | 'revocada';
      cuenta: { estado: 'activa' | 'bloqueada'; borrarEn: Date | null };
      prueba: {
        tipo: 'acudiente-autoriza' | 'acudiente-niega' | 'acudiente-revoca';
        version: string;
        textos: Record<string, string>;
      };
    },
  ) {
    const ip = ipDe(peticion);
    await this.limites.exigir('enlace-acudiente', ip, REGLA_ENLACES);
    const autoriza = cambio.acudiente === 'autorizada';
    const { token, hash } = nuevoToken();
    return this.db.transaction(async (tx) => {
      // Cambiar el hash en la misma instrucción que lo busca hace que sirva una sola vez.
      const [a] = await tx
        .update(acudientes)
        .set({
          estado: cambio.acudiente,
          tokenHash: hash,
          // Quien autorizó recibe un enlace para revocar, sin vencimiento; quien negó o
          // revocó, uno para arrepentirse.
          tokenAccion: autoriza ? 'revocar' : 'responder',
          tokenVenceEn: autoriza ? null : enDias(DIAS_ENLACE),
        })
        .where(
          and(
            this.enlaceVigente(tokenRecibido),
            eq(acudientes.tokenAccion, accion),
          ),
        )
        .returning();
      if (!a) throw new BadRequestException(ENLACE_INVALIDO);
      const [u] = await tx
        .update(usuarios)
        .set({ ...cambio.cuenta, updatedAt: new Date() })
        .where(eq(usuarios.id, a.usuarioId))
        .returning();
      if (cambio.cuenta.estado === 'bloqueada')
        await tx.delete(sesiones).where(eq(sesiones.userId, a.usuarioId));
      await tx.insert(consentimientos).values({
        ...cambio.prueba,
        usuarioId: a.usuarioId,
        fecha: new Date(),
        ip,
        acudiente: {
          nombre: a.nombre,
          correo: a.correo,
          parentesco: a.parentesco,
        },
      });
      return { a, u: u!, token };
    });
  }
}
