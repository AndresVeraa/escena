import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, eq, inArray, ne } from 'drizzle-orm';
import {
  calcularEdad,
  MAYORIA_DE_EDAD,
  type Miembro,
  type SolicitudMenor,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { EQUIPO } from '../comun/acceso/sesion.js';
import { AcudientesService } from './acudientes.service.js';
import {
  acudientes,
  consentimientos,
  dosPasos,
  sesiones,
  usuarios,
} from './tablas.js';

const esDelEquipo = inArray(usuarios.rol, [...EQUIPO]);

/** Lo que ve moderación de una cuenta: nunca el correo ni la fecha de nacimiento. */
export type FichaCuenta = {
  id: string;
  nombreUsuario: string;
  rol: string;
  creada: Date;
  esMenor: boolean;
  suspendida: boolean;
  esDelEquipo: boolean;
};

const taparCorreo = (correo: string) => {
  const [nombre = '', dominio = ''] = correo.split('@');
  return `${nombre.slice(0, 2)}•••@${dominio}`;
};

/** Las cuentas, vistas desde el panel de moderación. */
@Injectable()
export class EquipoService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly acudientes: AcudientesService,
  ) {}

  async ficha(id: string): Promise<FichaCuenta | null> {
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, id));
    return u
      ? {
          id: u.id,
          nombreUsuario: u.name,
          rol: u.rol,
          creada: u.createdAt,
          esMenor: calcularEdad(u.fechaNacimiento) < MAYORIA_DE_EDAD,
          suspendida: u.suspendida,
          esDelEquipo: (EQUIPO as readonly string[]).includes(u.rol),
        }
      : null;
  }

  /** Aunque estén suspendidas: en el panel hay que saber de quién se habla. */
  async nombres(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const filas = await this.db
      .select({ id: usuarios.id, nombre: usuarios.name })
      .from(usuarios)
      .where(inArray(usuarios.id, [...new Set(ids)]));
    return new Map(filas.map((f) => [f.id, f.nombre]));
  }

  /** Cuándo aceptó cada persona los textos de creador (independiente y dueña de su música). */
  async confirmaronSerCreador(
    ids: readonly string[],
  ): Promise<Map<string, Date>> {
    if (ids.length === 0) return new Map();
    const filas = await this.db
      .select({ id: consentimientos.usuarioId, fecha: consentimientos.fecha })
      .from(consentimientos)
      .where(
        and(
          inArray(consentimientos.usuarioId, [...ids]),
          eq(consentimientos.tipo, 'creador'),
        ),
      );
    return new Map(filas.map((f) => [f.id, f.fecha]));
  }

  /** hasta: undefined quita la suspensión; null es indefinida. */
  async suspender(
    db: BaseDatos,
    id: string,
    hasta: Date | null | undefined,
  ): Promise<void> {
    await db
      .update(usuarios)
      .set({
        suspendida: hasta !== undefined,
        suspendidaHasta: hasta ?? null,
        updatedAt: new Date(),
      })
      .where(eq(usuarios.id, id));
  }

  async conteos(): Promise<{ oyentes: number; creadores: number }> {
    const filas = await this.db
      .select({ rol: usuarios.rol, n: count() })
      .from(usuarios)
      .groupBy(usuarios.rol);
    const de = (rol: string) => filas.find((f) => f.rol === rol)?.n ?? 0;
    return { oyentes: de('fan'), creadores: de('artista') };
  }

  // --- Equipo ---

  async miembros(yo: string): Promise<Miembro[]> {
    const filas = await this.db
      .select()
      .from(usuarios)
      .where(esDelEquipo)
      .orderBy(usuarios.rol, usuarios.name);
    return filas.map((u) => ({
      id: u.id,
      nombreUsuario: u.name,
      rol: u.rol as Miembro['rol'],
      dosPasos: u.dosPasos,
      soyYo: u.id === yo,
    }));
  }

  /** ¿Hay alguien más que pueda decidir? */
  async hayOtro(yo: string, soloAdministracion: boolean): Promise<boolean> {
    const [otro] = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(
        and(
          soloAdministracion ? eq(usuarios.rol, 'administrador') : esDelEquipo,
          eq(usuarios.dosPasos, true),
          eq(usuarios.estado, 'activa'),
          ne(usuarios.id, yo),
        ),
      )
      .limit(1);
    return otro !== undefined;
  }

  async correosAdministracion(): Promise<string[]> {
    const filas = await this.db
      .select({ correo: usuarios.email })
      .from(usuarios)
      .where(eq(usuarios.rol, 'administrador'));
    return filas.map((f) => f.correo);
  }

  /**
   * Solo una cuenta de oyente adulta y confirmada. Quien publica música no modera la de
   * los demás: necesita otra cuenta.
   */
  async nombrar(
    quien: { nombreUsuario: string } | { correo: string },
    rol: 'moderador' | 'administrador',
  ): Promise<{ id: string; nombreUsuario: string }> {
    return this.db.transaction(async (tx) => {
      const [u] = await tx
        .select()
        .from(usuarios)
        .where(
          'correo' in quien
            ? eq(usuarios.email, quien.correo)
            : eq(usuarios.name, quien.nombreUsuario),
        )
        .for('update');
      if (!u) throw new NotFoundException('No existe esa cuenta.');
      const sirve =
        u.rol === 'fan' || (u.rol === 'moderador' && rol === 'administrador');
      if (!sirve)
        throw new ConflictException(
          u.rol === 'artista'
            ? 'Es una cuenta de creador. Para moderar necesita otra cuenta, de oyente.'
            : 'Esa cuenta ya es del equipo.',
        );
      if (
        u.estado !== 'activa' ||
        u.suspendida ||
        !u.emailVerified ||
        calcularEdad(u.fechaNacimiento) < MAYORIA_DE_EDAD
      )
        throw new BadRequestException(
          'La cuenta debe estar activa, con el correo confirmado y ser de una persona adulta.',
        );
      await tx
        .update(usuarios)
        .set({ rol, updatedAt: new Date() })
        .where(eq(usuarios.id, u.id));
      // Cambió el rol: una sesión abierta antes no hereda el permiso.
      await tx.delete(sesiones).where(eq(sesiones.userId, u.id));
      return { id: u.id, nombreUsuario: u.name };
    });
  }

  /** Vuelve a ser oyente, sin sesiones y sin el segundo paso. */
  async quitar(id: string): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [u] = await tx
        .update(usuarios)
        .set({ rol: 'fan', dosPasos: false, updatedAt: new Date() })
        .where(and(eq(usuarios.id, id), eq(usuarios.rol, 'moderador')))
        .returning({ nombre: usuarios.name });
      if (!u) throw new NotFoundException('Esa cuenta no es de moderación.');
      await tx.delete(dosPasos).where(eq(dosPasos.userId, id));
      await tx.delete(sesiones).where(eq(sesiones.userId, id));
      return u.nombre;
    });
  }

  /** Perdió el teléfono y los códigos: vuelve a configurarlo al entrar. Solo por comando. */
  async quitarDosPasos(correo: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [u] = await tx
        .update(usuarios)
        .set({ dosPasos: false, updatedAt: new Date() })
        .where(and(eq(usuarios.email, correo), esDelEquipo))
        .returning({ id: usuarios.id });
      if (!u) return false;
      await tx.delete(dosPasos).where(eq(dosPasos.userId, u.id));
      await tx.delete(sesiones).where(eq(sesiones.userId, u.id));
      return true;
    });
  }

  // --- Menores: consultar y reenviar. Autorizar solo lo hace el acudiente ---

  private sinAutorizar() {
    return this.db
      .select({ u: usuarios, a: acudientes })
      .from(usuarios)
      .innerJoin(acudientes, eq(acudientes.usuarioId, usuarios.id))
      .where(ne(acudientes.estado, 'autorizada'))
      .orderBy(usuarios.createdAt)
      .limit(200);
  }

  async cuantosMenores(): Promise<number> {
    const [fila] = await this.db
      .select({ n: count() })
      .from(acudientes)
      .where(eq(acudientes.estado, 'pendiente'));
    return fila?.n ?? 0;
  }

  async menores(): Promise<SolicitudMenor[]> {
    return (await this.sinAutorizar()).map(({ u, a }) => ({
      id: u.id,
      nombreUsuario: u.name,
      edad: calcularEdad(u.fechaNacimiento),
      parentesco: a.parentesco,
      correoAcudiente: taparCorreo(a.correo),
      estado:
        a.estado === 'pendiente'
          ? a.tokenVenceEn && a.tokenVenceEn < new Date()
            ? 'vencida'
            : 'pendiente'
          : (a.estado as 'negada' | 'revocada'),
      venceEn:
        a.estado === 'pendiente'
          ? (a.tokenVenceEn?.toISOString() ?? null)
          : null,
      borrarEn: u.borrarEn?.toISOString() ?? null,
    }));
  }

  async reenviarAcudiente(id: string): Promise<void> {
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, id));
    if (!u) throw new NotFoundException('No existe esa solicitud.');
    await this.acudientes.reenviar({
      usuarioId: u.id,
      nombreUsuario: u.name,
      correo: u.email,
      estado: u.estado,
    });
  }
}
