import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  lt,
  sql,
} from 'drizzle-orm';
import {
  DIAS_PARA_APELAR,
  NOMBRES_DURACION,
  NOMBRES_MOTIVO,
  NOMBRES_TIPO,
  sePuedeMarcar,
  sePuedeOcultar,
  type DetalleCaso,
  type MedidaTomada,
  type NuevoReporte,
  type ResolverCaso,
  type ResumenCaso,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import type { Lector } from '../comun/acceso/lector.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { EquipoService, type FichaCuenta } from '../cuentas/equipo.service.js';
import { TEXTOS_CORREOS } from '../cuentas/textos-correos.js';
import { MediosService } from '../medios/medios.service.js';
import { ContenidoService } from './contenido.service.js';
import { EfectosService } from './efectos.service.js';
import { RegistroService } from './registro.service.js';
import { casos, medidas, reportes } from './tablas.js';

type Caso = typeof casos.$inferSelect;
type Medida = typeof medidas.$inferSelect;

const DIA = 24 * 60 * 60_000;
/** Con esta cantidad de reportes falsos, los suyos ya no ocultan nada sin revisar. */
const REPORTES_FALSOS = 3;
const MAXIMO_COPIA = 20_000;
const EN_COLA = 100;

export const hashDeEnlace = (token: string) =>
  createHash('sha256').update(token).digest('base64url');
export const esAdministracion = (s: Sesion) => s.rol === 'administrador';

export const verMedida = (m: Medida): MedidaTomada => ({
  id: m.id,
  tipo: m.tipo,
  motivo: m.motivo,
  explicacion: m.explicacion,
  fecha: m.fecha.toISOString(),
  hasta: m.hasta?.toISOString() ?? null,
  oculto: m.oculto,
  estado: m.estado,
});

/** Los reportes de la comunidad y lo que se decide con ellos. */
@Injectable()
export class CasosService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly contenido: ContenidoService,
    private readonly efectos: EfectosService,
    private readonly equipo: EquipoService,
    private readonly directorio: DirectorioService,
    private readonly medios: MediosService,
    private readonly registro: RegistroService,
  ) {}

  // --- Reportar ---

  async reportar(datos: NuevoReporte, lector: Lector): Promise<void> {
    const { tipo, id, motivo, detalle } = datos;
    const visto = await this.contenido.reportado(datos, lector);
    if (!visto) throw new NotFoundException('Esto ya no está disponible.');
    const yo = lector.usuarioId!;
    const ficha = visto.autorId ? await this.equipo.ficha(visto.autorId) : null;
    // En una conversación cada persona puede reportar a la otra: son dos casos.
    const clave = `${tipo}:${id}:${visto.copia ? visto.autorId : ''}`;
    const urgente = motivo === 'menores';

    const avisar = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      await tx
        .insert(casos)
        .values({
          clave,
          tipo,
          objetoId: id,
          autorId: visto.autorId,
          autorNombre: ficha?.nombreUsuario,
          titulo: visto.titulo,
          texto: visto.texto,
          archivos: visto.archivos,
          medios: visto.medios,
        })
        .onConflictDoNothing();
      const [caso] = await tx
        .select()
        .from(casos)
        .where(and(eq(casos.clave, clave), eq(casos.estado, 'abierto')))
        .for('update');
      if (!caso) throw new ConflictException('Vuelve a intentarlo.');
      const [nuevo] = await tx
        .insert(reportes)
        .values({
          casoId: caso.id,
          usuarioId: yo,
          tipo,
          objetoId: id,
          motivo,
          detalle,
          copia: visto.copia,
        })
        .onConflictDoNothing()
        .returning({ id: reportes.id });
      if (!nuevo) return null;

      await this.medios.retener(tx, visto.medios, true);
      const pasaAUrgente = urgente && !caso.urgente;
      const preventivo =
        pasaAUrgente &&
        sePuedeOcultar(tipo) &&
        (await this.merecePrevencion(tx, clave, yo));
      await tx
        .update(casos)
        .set({
          urgente: caso.urgente || urgente,
          ocultoPreventivo: caso.ocultoPreventivo || preventivo,
          ...this.sumarVersion(caso, visto),
        })
        .where(eq(casos.id, caso.id));
      if (preventivo) await this.efectos.deContenido(tx, tipo, id);
      return pasaAUrgente ? caso.numero : null;
    });
    if (avisar === null) return;
    // La persona ya reportó: si un aviso falla no se le muestra un error por eso.
    for (const correo of await this.equipo.correosAdministracion())
      await this.correos.enviar(this.textos.casoUrgente(correo, avisar));
  }

  /** Si editó lo reportado, quedan las dos versiones. */
  private sumarVersion(
    caso: Caso,
    visto: Pick<Caso, 'texto' | 'archivos' | 'medios'>,
  ) {
    const cambio =
      !caso.texto.includes(visto.texto) &&
      caso.texto.length + visto.texto.length < MAXIMO_COPIA;
    const claves = new Set(caso.archivos.map((a) => a.clave));
    return {
      texto: cambio
        ? `${caso.texto}\n\n— Versión más reciente —\n${visto.texto}`
        : caso.texto,
      archivos: [
        ...caso.archivos,
        ...visto.archivos.filter((a) => !claves.has(a.clave)),
      ].slice(0, 20),
      medios: [...new Set([...caso.medios, ...visto.medios])],
    };
  }

  /**
   * Se oculta con el primer reporte, salvo que eso mismo ya se haya revisado y descartado,
   * o que quien reporta tenga varios reportes falsos de este tipo.
   */
  private async merecePrevencion(
    db: BaseDatos,
    clave: string,
    quien: string,
  ): Promise<boolean> {
    const descartadoUrgente = and(
      eq(casos.descartado, true),
      eq(casos.urgente, true),
    );
    const [mismo] = await db
      .select({ id: casos.id })
      .from(casos)
      .where(and(eq(casos.clave, clave), descartadoUrgente))
      .limit(1);
    if (mismo) return false;
    const [falsos] = await db
      .select({ n: count() })
      .from(reportes)
      .innerJoin(casos, eq(casos.id, reportes.casoId))
      .where(
        and(
          eq(reportes.usuarioId, quien),
          eq(reportes.motivo, 'menores'),
          descartadoUrgente,
        ),
      );
    return falsos!.n < REPORTES_FALSOS;
  }

  // --- Cola ---

  private async resumir(filas: Caso[], yo: Sesion): Promise<ResumenCaso[]> {
    if (filas.length === 0) return [];
    const deReportes = await this.db
      .select({
        casoId: reportes.casoId,
        motivo: reportes.motivo,
        n: count(),
      })
      .from(reportes)
      .where(
        inArray(
          reportes.casoId,
          filas.map((c) => c.id),
        ),
      )
      .groupBy(reportes.casoId, reportes.motivo)
      .orderBy(desc(count()));
    return filas.map((c) => {
      const suyos = deReportes.filter((r) => r.casoId === c.id);
      return {
        id: c.id,
        numero: c.numero,
        tipo: c.tipo,
        motivos: suyos.map((r) => r.motivo),
        reportes: suyos.reduce((n, r) => n + r.n, 0),
        fecha: c.abierto.toISOString(),
        urgente: c.urgente,
        extracto: this.reservado(c, yo)
          ? 'Reservado para administración'
          : (c.texto || c.titulo).slice(0, 140),
        autor: c.autorNombre,
      };
    });
  }

  /** Lo urgente solo lo abre administración: cuantas menos personas lo vean, mejor. */
  private reservado = (c: Caso, yo: Sesion) =>
    c.urgente && !esAdministracion(yo);

  async cola(
    yo: Sesion,
    estado: 'abierto' | 'cerrado',
  ): Promise<ResumenCaso[]> {
    const cuantos = sql`(select count(*) from ${reportes} where ${reportes.casoId} = ${casos.id})`;
    const filas = await this.db
      .select()
      .from(casos)
      .where(eq(casos.estado, estado))
      .orderBy(
        ...(estado === 'abierto'
          ? [desc(casos.urgente), desc(cuantos), asc(casos.abierto)]
          : [desc(casos.cerrado)]),
      )
      .limit(EN_COLA);
    return this.resumir(filas, yo);
  }

  async conteos(): Promise<{ casos: number; urgentes: number }> {
    const filas = await this.db
      .select({ urgente: casos.urgente, n: count() })
      .from(casos)
      .where(eq(casos.estado, 'abierto'))
      .groupBy(casos.urgente);
    return {
      casos: filas.reduce((n, f) => n + f.n, 0),
      urgentes: filas.find((f) => f.urgente)?.n ?? 0,
    };
  }

  // --- Un caso ---

  private impedimento(
    c: Caso,
    ficha: FichaCuenta | null,
    yo: Sesion,
  ): string | null {
    if (c.estado === 'cerrado') return 'Este caso ya se cerró.';
    if (c.autorId === yo.usuarioId)
      return 'Es contenido tuyo: lo debe decidir otra persona del equipo.';
    if (esAdministracion(yo)) return null;
    if (c.urgente) return 'Solo administración decide estos casos.';
    if (ficha?.esDelEquipo)
      return 'Es de alguien del equipo: lo decide administración.';
    return null;
  }

  private async uno(id: string): Promise<Caso> {
    const [c] = await this.db.select().from(casos).where(eq(casos.id, id));
    if (!c) throw new NotFoundException('Ese caso no existe o ya se borró.');
    return c;
  }

  async detalle(id: string, yo: Sesion): Promise<DetalleCaso> {
    const c = await this.uno(id);
    const [resumen] = await this.resumir([c], yo);
    const reservado = this.reservado(c, yo);
    const [suyos, ahora, ficha, deCuenta] = await Promise.all([
      this.db
        .select()
        .from(reportes)
        .where(eq(reportes.casoId, id))
        .orderBy(desc(reportes.fecha))
        .limit(50),
      this.contenido.ver(c.tipo, c.objetoId),
      c.autorId ? this.equipo.ficha(c.autorId) : null,
      c.autorId
        ? this.db
            .select()
            .from(medidas)
            .where(eq(medidas.usuarioId, c.autorId))
            .orderBy(desc(medidas.fecha))
            .limit(30)
        : [],
    ]);
    const medida = deCuenta.find((m) => m.casoId === id);
    return {
      ...resumen!,
      estado: c.estado,
      contenido: {
        titulo: c.titulo,
        texto: reservado ? '' : c.texto,
        ruta: ahora && !ahora.oculto ? ahora.ruta : null,
        oculto: ahora?.oculto ?? false,
        explicito: ahora?.explicito ?? false,
        borrado: ahora === null && sePuedeOcultar(c.tipo),
      },
      archivos: reservado
        ? []
        : c.archivos.map(({ clase }, n) => ({
            clase,
            url: `/api/moderacion/casos/${id}/archivos/${n}`,
          })),
      archivosReservados: reservado ? c.archivos.length : 0,
      detalles: suyos.map((r) => ({
        motivo: r.motivo,
        detalle: reservado ? '' : r.detalle,
        fecha: r.fecha.toISOString(),
        copia: reservado ? null : r.copia,
      })),
      cuenta: ficha && {
        nombreUsuario: ficha.nombreUsuario,
        rol: ficha.rol,
        creada: ficha.creada.toISOString(),
        esMenor: ficha.esMenor,
        suspendida: ficha.suspendida,
        esDelEquipo: ficha.esDelEquipo,
        medidas: deCuenta.map(verMedida),
      },
      medida: medida ? verMedida(medida) : null,
      acciones: await this.registro.deCaso(id),
      impedimento: this.impedimento(c, ficha, yo),
      puedeIndefinida: esAdministracion(yo),
    };
  }

  /** La clave del archivo, solo si esta persona puede verlo. */
  async archivo(id: string, n: number, yo: Sesion) {
    const c = await this.uno(id);
    const archivo = c.archivos[n];
    if (!archivo) throw new NotFoundException();
    if (this.reservado(c, yo)) throw new ForbiddenException();
    return { ...archivo, caso: { id: c.id, numero: c.numero } };
  }

  // --- Decidir ---

  async resolver(id: string, d: ResolverCaso, yo: Sesion): Promise<void> {
    const token = randomBytes(32).toString('base64url');
    // Se lee antes: dentro de la transacción solo se usa su propia conexión.
    const antes = await this.uno(id);
    const [ficha, ahora] = await Promise.all([
      antes.autorId ? this.equipo.ficha(antes.autorId) : null,
      this.contenido.ver(antes.tipo, antes.objetoId),
    ]);
    const creada = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      // Dos personas no deciden el mismo caso: la segunda espera y lo encuentra cerrado.
      const [c] = await tx
        .select()
        .from(casos)
        .where(eq(casos.id, id))
        .for('update');
      if (!c) throw new NotFoundException('Ese caso no existe o ya se borró.');
      if (c.estado === 'cerrado')
        throw new ConflictException('Otra persona ya cerró este caso.');
      const no = this.impedimento(c, ficha, yo);
      if (no) throw new ForbiddenException(no);
      if (d.decision !== 'descartar')
        this.exigirPosible(c, d, ficha, ahora !== null, yo);

      await tx
        .update(casos)
        .set({
          estado: 'cerrado',
          cerrado: new Date(),
          ocultoPreventivo: false,
          descartado: d.decision === 'descartar',
          conservar: d.decision !== 'descartar' && d.motivo === 'menores',
        })
        .where(eq(casos.id, id));
      await tx
        .update(reportes)
        .set({ estado: 'atendido' })
        .where(eq(reportes.casoId, id));

      const medida = await this.aplicar(tx, c, d, ficha, token, yo);
      await this.registro.anotar(tx, yo, {
        ...TEXTO_ACCION(d),
        nota: d.nota,
        caso: c,
      });
      return medida;
    });
    if (creada) await this.avisar(creada, token);
  }

  private exigirPosible(
    c: Caso,
    d: Exclude<ResolverCaso, { decision: 'descartar' }>,
    ficha: FichaCuenta | null,
    existe: boolean,
    yo: Sesion,
  ): void {
    const oculta =
      d.decision === 'ocultar' || (d.decision === 'suspender' && d.ocultar);
    if (d.motivo === 'menores' && !esAdministracion(yo))
      throw new ForbiddenException(
        'Ese motivo lo decide administración. Repórtalo tú con ese motivo y le llega de inmediato.',
      );
    if (
      (oculta && !sePuedeOcultar(c.tipo)) ||
      (d.decision === 'explicito' && !sePuedeMarcar(c.tipo))
    )
      throw new ConflictException('Eso no se puede hacer con lo reportado.');
    if ((oculta || d.decision === 'explicito') && !existe)
      throw new ConflictException(
        'Ya lo borraron. Puedes descartar, advertir o suspender sin ocultar.',
      );
    if (d.decision === 'advertir' || d.decision === 'suspender') {
      if (!ficha)
        throw new ConflictException('Esa cuenta no existe o ya se eliminó.');
      if (ficha.esDelEquipo && d.decision === 'suspender')
        throw new ConflictException(
          'Primero hay que quitarle el permiso de moderar.',
        );
    }
    if (
      d.decision === 'suspender' &&
      d.duracion === 'indefinida' &&
      !esAdministracion(yo)
    )
      throw new ForbiddenException(
        'Una suspensión indefinida la decide administración.',
      );
  }

  /** null si no hay a quién avisarle (descartado, o un artista de ejemplo). */
  private async aplicar(
    tx: BaseDatos,
    c: Caso,
    d: ResolverCaso,
    ficha: FichaCuenta | null,
    token: string,
    yo: Sesion,
  ): Promise<Medida | null> {
    if (d.decision === 'descartar') {
      if (c.ocultoPreventivo)
        await this.efectos.deContenido(tx, c.tipo, c.objetoId);
      return null;
    }
    const oculto =
      d.decision === 'ocultar' || (d.decision === 'suspender' && d.ocultar);
    if (d.decision === 'explicito')
      await this.contenido.cambiar(tx, c.tipo, c.objetoId, { explicito: true });
    if (!ficha) {
      if (oculto)
        await this.contenido.cambiar(tx, c.tipo, c.objetoId, { oculto });
      return null;
    }
    const ahora = Date.now();
    const [medida] = await tx
      .insert(medidas)
      .values({
        casoId: c.id,
        usuarioId: ficha.id,
        tipo: d.decision,
        motivo: d.motivo,
        explicacion: d.explicacion,
        sobre: sobreQue(c),
        objetoTipo: c.tipo,
        objetoId: c.objetoId,
        oculto,
        hasta:
          d.decision === 'suspender' && d.duracion !== 'indefinida'
            ? new Date(ahora + Number(d.duracion) * DIA)
            : null,
        moderadorId: yo.usuarioId,
        tokenHash: hashDeEnlace(token),
        apelarHasta: new Date(ahora + DIAS_PARA_APELAR * DIA),
      })
      .returning();
    if (oculto || c.ocultoPreventivo)
      await this.efectos.deContenido(tx, c.tipo, c.objetoId);
    if (d.decision === 'suspender') await this.efectos.deCuenta(tx, ficha.id);
    return medida!;
  }

  private async avisar(m: Medida, token: string): Promise<void> {
    const correo = await this.directorio.correoParaAvisar(m.usuarioId);
    if (!correo) return;
    const { asunto, que } = LO_QUE_PASO[m.tipo](m);
    await this.correos.enviar(
      this.textos.medidaTomada(correo, {
        asunto,
        que,
        motivo: NOMBRES_MOTIVO[m.motivo].toLowerCase(),
        explicacion: m.explicacion,
        responder:
          m.motivo === 'derechos'
            ? 'Si la obra es tuya o tienes permiso, respóndenos y cuéntanos cómo lo tienes.'
            : 'Si crees que es un error, puedes apelar.',
        token,
      }),
    );
  }

  // --- Tareas ---

  /** Levanta las suspensiones que ya cumplieron su tiempo. */
  /** Devuelve cuándo termina la próxima suspensión, si hay alguna. */
  async levantarVencidas(ahora = new Date()): Promise<Date | null> {
    const vencidas = await this.db
      .select({ usuarioId: medidas.usuarioId })
      .from(medidas)
      .where(
        and(
          eq(medidas.tipo, 'suspender'),
          eq(medidas.estado, 'vigente'),
          lt(medidas.hasta, ahora),
        ),
      );
    for (const usuarioId of new Set(vencidas.map((m) => m.usuarioId))) {
      const termino = await this.db.transaction(async (transaccion) => {
        const tx = transaccion as BaseDatos;
        const cumplidas = await tx
          .update(medidas)
          .set({ estado: 'cumplida' })
          .where(
            and(
              eq(medidas.usuarioId, usuarioId),
              eq(medidas.tipo, 'suspender'),
              eq(medidas.estado, 'vigente'),
              lt(medidas.hasta, ahora),
            ),
          )
          .returning();
        // Lo que se ocultó junto con la suspensión sigue oculto: pasa a ser su propia medida.
        for (const m of cumplidas.filter((x) => x.oculto))
          await tx
            .update(medidas)
            .set({ estado: 'vigente', tipo: 'ocultar', hasta: null })
            .where(eq(medidas.id, m.id));
        await this.efectos.deCuenta(tx, usuarioId);
        return cumplidas.length > 0;
      });
      const sigue = (await this.equipo.ficha(usuarioId))?.suspendida;
      const correo = await this.directorio.correoParaAvisar(usuarioId);
      if (termino && !sigue && correo)
        await this.correos.enviar(this.textos.suspensionTerminada(correo));
    }
    const [proxima] = await this.db
      .select({ hasta: medidas.hasta })
      .from(medidas)
      .where(
        and(
          eq(medidas.tipo, 'suspender'),
          eq(medidas.estado, 'vigente'),
          isNotNull(medidas.hasta),
        ),
      )
      .orderBy(medidas.hasta)
      .limit(1);
    return proxima?.hasta ?? null;
  }

  /** Los casos cerrados y sus copias se conservan 6 meses. */
  async borrarViejos(ahora = new Date()): Promise<void> {
    const limite = new Date(ahora);
    limite.setMonth(limite.getMonth() - 6);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const borrados = await tx
        .delete(casos)
        .where(
          and(
            eq(casos.estado, 'cerrado'),
            eq(casos.conservar, false),
            lt(casos.cerrado, limite),
            sql`not exists (select 1 from ${medidas} where ${medidas.casoId} = ${casos.id} and ${medidas.apelada} is not null and ${medidas.respondida} is null)`,
          ),
        )
        .returning({ medios: casos.medios });
      const suyos = [...new Set(borrados.flatMap((c) => c.medios))];
      if (suyos.length === 0) return;
      const siguen = new Set(
        (await tx.select({ medios: casos.medios }).from(casos)).flatMap(
          (c) => c.medios,
        ),
      );
      await this.medios.retener(
        tx,
        suyos.filter((m) => !siguen.has(m)),
        false,
      );
    });
  }
}

const sobreQue = (c: Pick<Caso, 'tipo' | 'titulo'>): string =>
  c.tipo === 'conversacion'
    ? 'una conversación privada'
    : c.tipo === 'solicitud-fecha'
      ? 'una solicitud de fecha'
      : c.tipo === 'comentario'
        ? 'un comentario'
        : `${NOMBRES_TIPO[c.tipo].toLowerCase()}: «${c.titulo}»`;

const dia = (f: Date) =>
  f.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Bogota',
  });

const LO_QUE_PASO: Record<
  Medida['tipo'],
  (m: Medida) => { asunto: string; que: string }
> = {
  ocultar: (m) =>
    m.motivo === 'derechos'
      ? {
          asunto:
            'Retiramos contenido tuyo por un reclamo de derechos de autor',
          que: `Alguien nos dijo que no tienes los derechos de esto, y lo retiramos mientras se aclara (${m.sobre}). No lo borramos.`,
        }
      : {
          asunto: 'Ocultamos contenido tuyo en Escena',
          que: `Revisamos un reporte y ocultamos esto (${m.sobre}). Nadie más lo puede ver, pero no lo borramos.`,
        },
  explicito: (m) => ({
    asunto: 'Marcamos contenido tuyo como explícito',
    que: `Revisamos un reporte y marcamos esto como explícito (${m.sobre}). Sigue publicado, y solo lo ven personas adultas que lo activaron en Ajustes. No es una sanción.`,
  }),
  advertir: (m) => ({
    asunto: 'Una advertencia sobre tu cuenta de Escena',
    que: `Revisamos un reporte (${m.sobre}) y va contra las normas de Escena. Por ahora es solo una advertencia: tu cuenta sigue activa.`,
  }),
  suspender: (m) => ({
    asunto: 'Suspendimos tu cuenta de Escena',
    que: `Revisamos un reporte (${m.sobre}) y suspendimos tu cuenta ${m.hasta ? `hasta el ${dia(m.hasta)}` : 'de forma indefinida'}. No borramos nada: tu perfil y tu música dejan de verse mientras dure. Puedes entrar para descargar tus datos.`,
  }),
};

const TEXTO_ACCION = (
  d: ResolverCaso,
): { accion: string; detalle?: string } => {
  if (d.decision === 'descartar') return { accion: 'Descartó el caso' };
  const detalle = `Motivo: ${NOMBRES_MOTIVO[d.motivo].toLowerCase()}`;
  switch (d.decision) {
    case 'ocultar':
      return { accion: 'Ocultó el contenido', detalle };
    case 'explicito':
      return { accion: 'Marcó como explícito', detalle };
    case 'advertir':
      return { accion: 'Advirtió a la cuenta', detalle };
    case 'suspender':
      return {
        accion: `Suspendió la cuenta (${NOMBRES_DURACION[d.duracion].toLowerCase()})`,
        detalle: d.ocultar
          ? `${detalle}. También ocultó el contenido`
          : detalle,
      };
  }
};
