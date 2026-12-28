import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type {
  Apelacion,
  CodigoError,
  MedidaApelable,
  MedidaTomada,
  ResolverApelacion,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { EquipoService } from '../cuentas/equipo.service.js';
import { TEXTOS_CORREOS } from '../cuentas/textos-correos.js';
import { esAdministracion, hashDeEnlace, verMedida } from './casos.service.js';
import { ContenidoService } from './contenido.service.js';
import { EfectosService } from './efectos.service.js';
import { RegistroService } from './registro.service.js';
import { casos, medidas } from './tablas.js';

type Medida = typeof medidas.$inferSelect;
const porResolver = and(isNotNull(medidas.apelada), isNull(medidas.respondida));

const enlaceInvalido = () =>
  new BadRequestException({
    message: 'Este enlace no sirve o ya venció.',
    codigo: 'enlace-invalido' satisfies CodigoError,
  });

/** Una medida se apela una sola vez, desde el enlace del correo. */
@Injectable()
export class ApelacionesService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly equipo: EquipoService,
    private readonly directorio: DirectorioService,
    private readonly efectos: EfectosService,
    private readonly contenido: ContenidoService,
    private readonly registro: RegistroService,
  ) {}

  // --- Quien recibió la medida ---

  async ver(token: string): Promise<MedidaApelable> {
    const [m] = await this.db
      .select()
      .from(medidas)
      .where(eq(medidas.tokenHash, hashDeEnlace(token)));
    if (!m || (!m.apelada && m.apelarHasta < new Date()))
      throw enlaceInvalido();
    const { tipo, motivo, explicacion, fecha, hasta } = verMedida(m);
    return {
      tipo,
      motivo,
      explicacion,
      fecha,
      hasta,
      sobre: m.sobre,
      estado: !m.apelada
        ? 'disponible'
        : !m.respondida
          ? 'enviada'
          : m.estado === 'levantada'
            ? 'aceptada'
            : 'negada',
      apelarHasta: m.apelarHasta.toISOString(),
      respuesta: m.respuesta,
    };
  }

  async apelar(token: string, texto: string): Promise<void> {
    // En una sola instrucción: dos envíos a la vez no cuentan como dos apelaciones.
    const [m] = await this.db
      .update(medidas)
      .set({ apelacion: texto, apelada: new Date() })
      .where(
        and(
          eq(medidas.tokenHash, hashDeEnlace(token)),
          isNull(medidas.apelada),
        ),
      )
      .returning();
    if (!m) throw enlaceInvalido();
    if (m.apelarHasta >= new Date()) return;
    await this.db
      .update(medidas)
      .set({ apelacion: null, apelada: null })
      .where(eq(medidas.id, m.id));
    throw enlaceInvalido();
  }

  async mias(usuarioId: string): Promise<(MedidaTomada & { sobre: string })[]> {
    const filas = await this.db
      .select()
      .from(medidas)
      .where(eq(medidas.usuarioId, usuarioId))
      .orderBy(desc(medidas.fecha));
    return filas.map((m) => ({ ...verMedida(m), sobre: m.sobre }));
  }

  // --- Equipo ---

  async cuantas(): Promise<number> {
    const [f] = await this.db
      .select({ n: count() })
      .from(medidas)
      .where(porResolver);
    return f?.n ?? 0;
  }

  private impedimento(m: Medida, yo: Sesion, hayOtro: boolean): string | null {
    if (m.usuarioId === yo.usuarioId) return 'Es una medida sobre tu cuenta.';
    if (
      !esAdministracion(yo) &&
      (m.motivo === 'menores' || (m.tipo === 'suspender' && m.hasta === null))
    )
      return 'Esta apelación la decide administración.';
    if (m.moderadorId === yo.usuarioId && hayOtro)
      return 'Tú tomaste esta medida: la apelación la decide otra persona.';
    return null;
  }

  /** Lo delicado solo lo puede tomar administración: ahí "otra persona" es otra de ahí. */
  private hayOtro(m: Medida, yo: Sesion): Promise<boolean> {
    return this.equipo.hayOtro(
      yo.usuarioId,
      m.motivo === 'menores' || (m.tipo === 'suspender' && m.hasta === null),
    );
  }

  async pendientes(yo: Sesion): Promise<Apelacion[]> {
    const filas = await this.db
      .select()
      .from(medidas)
      .where(porResolver)
      .orderBy(asc(medidas.apelada))
      .limit(100);
    const nombres = await this.equipo.nombres(filas.map((m) => m.usuarioId));
    return Promise.all(
      filas.map(async (m) => ({
        ...verMedida(m),
        sobre: m.sobre,
        autor: nombres.get(m.usuarioId) ?? 'cuenta eliminada',
        texto: m.apelacion!,
        enviada: m.apelada!.toISOString(),
        casoId: m.casoId,
        impedimento: this.impedimento(m, yo, await this.hayOtro(m, yo)),
        mismaPersona: m.moderadorId === yo.usuarioId,
      })),
    );
  }

  async resolver(id: string, d: ResolverApelacion, yo: Sesion): Promise<void> {
    const [antes] = await this.db
      .select()
      .from(medidas)
      .where(eq(medidas.id, id));
    if (!antes?.apelada)
      throw new NotFoundException('No existe esa apelación.');
    const no = this.impedimento(antes, yo, await this.hayOtro(antes, yo));
    if (no) throw new ForbiddenException(no);
    const m = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [m] = await tx
        .select()
        .from(medidas)
        .where(eq(medidas.id, id))
        .for('update');
      if (!m || m.respondida)
        throw new ConflictException('Otra persona ya la respondió.');
      await tx
        .update(medidas)
        .set({
          respondida: new Date(),
          respuesta: d.respuesta,
          ...(d.acepta ? { estado: 'levantada' as const } : {}),
        })
        .where(eq(medidas.id, id));
      if (d.acepta) await this.deshacer(tx, m);
      const [caso] = m.casoId
        ? await tx
            .select({ id: casos.id, numero: casos.numero })
            .from(casos)
            .where(eq(casos.id, m.casoId))
        : [];
      await this.registro.anotar(tx, yo, {
        accion: d.acepta ? 'Aceptó la apelación' : 'Negó la apelación',
        detalle:
          m.moderadorId === yo.usuarioId
            ? 'La decidió la misma persona que tomó la medida: no había nadie más'
            : '',
        nota: d.nota,
        caso,
      });
      return m;
    });
    const correo = await this.directorio.correoParaAvisar(m.usuarioId);
    if (correo)
      await this.correos.enviar(
        this.textos.apelacionResuelta(correo, { ...d, sobre: m.sobre }),
      );
  }

  private async deshacer(tx: BaseDatos, m: Medida): Promise<void> {
    if (m.oculto) await this.efectos.deContenido(tx, m.objetoTipo, m.objetoId);
    if (m.tipo === 'suspender') await this.efectos.deCuenta(tx, m.usuarioId);
    if (m.tipo === 'explicito') {
      const [otra] = await tx
        .select({ id: medidas.id })
        .from(medidas)
        .where(
          and(
            eq(medidas.objetoId, m.objetoId),
            eq(medidas.tipo, 'explicito'),
            eq(medidas.estado, 'vigente'),
          ),
        );
      if (!otra)
        await this.contenido.cambiar(tx, m.objetoTipo, m.objetoId, {
          explicito: false,
        });
    }
    // Ya no es prueba de nada: vuelve al plazo normal de 6 meses.
    if (m.casoId)
      await tx
        .update(casos)
        .set({ conservar: false })
        .where(eq(casos.id, m.casoId));
  }
}
