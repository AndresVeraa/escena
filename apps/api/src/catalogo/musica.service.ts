import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  max,
  ne,
  sql,
} from 'drizzle-orm';
import {
  CANCIONES_POR_TIPO,
  cantidadValida,
  hoyEnColombia,
  NOMBRES_CREDITO,
  NOMBRES_TIPO_LANZAMIENTO,
  TEXTOS_DERECHOS,
  type CancionEstudio,
  type CreditoRecibido,
  type EditarCancion,
  type EditarLanzamiento,
  type LanzamientoEstudio,
  type NuevoCredito,
  type PublicarLanzamiento,
  type ResultadoAudio,
  type ResumenLanzamiento,
  type TipoLanzamiento,
} from '@escena/tipos';
import { ALMACEN, direccionDe, type Almacen } from '../archivos/almacen.js';
import {
  archivosDe,
  sinNulos,
  type ConModeracion,
  type Moderable,
} from '../comun/moderable.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Eventos } from '../comun/eventos.js';
import { Actividad, cuandoToca } from '../comun/actividad.js';
import { TareaPeriodica } from '../comun/tarea-periodica.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { MetricasService } from '../estadisticas/metricas.service.js';
import { MediosService, type Medio } from '../medios/medios.service.js';
import {
  exigirVerificado,
  PerfilService,
  type FilaArtista,
} from './perfil.service.js';
import {
  artistas,
  canciones,
  creditos,
  lanzamientos,
  SIN_PORTADA,
} from './tablas.js';
import { ordenDelNombre, slugDe, tituloDelNombre } from './nombres.js';

type FilaLanzamiento = typeof lanzamientos.$inferSelect;
type FilaCancion = typeof canciones.$inferSelect;
const MAXIMO_CREDITOS = 20;
const MAXIMO_LANZAMIENTOS = 200;
/** Se puede programar hasta con un año. */
const PROGRAMAR_MAXIMO_MS = 366 * 24 * 60 * 60_000;

const noExiste = () =>
  new NotFoundException('No encontramos esa música en tu estudio.');
const tipoPara = (n: number): TipoLanzamiento =>
  n === 1 ? 'sencillo' : n <= CANCIONES_POR_TIPO.ep.max ? 'ep' : 'album';

/** "Mi música": lanzamientos, canciones y créditos de quien tiene la sesión. */
@Injectable()
export class MusicaService
  implements
    OnModuleInit,
    OnApplicationBootstrap,
    OnModuleDestroy,
    ConModeracion
{
  private readonly programados: TareaPeriodica;

  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
    @Inject(REPORTE_ERRORES) reporte: ReporteErrores,
    private readonly medios: MediosService,
    private readonly perfiles: PerfilService,
    private readonly eventos: Eventos,
    private readonly metricas: MetricasService,
    actividad: Actividad,
  ) {
    this.programados = new TareaPeriodica(
      'lanzamientos-programados',
      60_000,
      cuandoToca(actividad, () => this.publicarProgramados()),
      reporte,
    );
  }

  onModuleInit(): void {
    this.medios.alTerminar((db, medio) => this.audioListo(db, medio));
  }
  onApplicationBootstrap(): void {
    this.programados.arrancar();
  }
  onModuleDestroy(): Promise<void> {
    return this.programados.parar();
  }

  // --- Dueño ---

  private async lanzamiento(
    usuarioId: string,
    id: string,
  ): Promise<{ a: FilaArtista; l: FilaLanzamiento }> {
    const a = await this.perfiles.propio(usuarioId);
    const [l] = await this.db
      .select()
      .from(lanzamientos)
      .where(and(eq(lanzamientos.id, id), eq(lanzamientos.artistaId, a.id)));
    if (!l) throw noExiste();
    return { a, l };
  }

  private async cancion(usuarioId: string, id: string) {
    const a = await this.perfiles.propio(usuarioId);
    const [fila] = await this.db
      .select({ c: canciones, l: lanzamientos })
      .from(canciones)
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .where(and(eq(canciones.id, id), eq(canciones.artistaId, a.id)));
    if (!fila) throw noExiste();
    return { a, ...fila };
  }

  // --- Leer ---

  async listar(usuarioId: string): Promise<ResumenLanzamiento[]> {
    const a = await this.perfiles.propio(usuarioId);
    const discos = await this.db
      .select()
      .from(lanzamientos)
      .where(eq(lanzamientos.artistaId, a.id))
      .orderBy(desc(lanzamientos.creado), desc(lanzamientos.fecha))
      .limit(MAXIMO_LANZAMIENTOS);
    const pistas = await this.db
      .select({
        id: canciones.id,
        lanzamientoId: canciones.lanzamientoId,
        estado: canciones.estado,
      })
      .from(canciones)
      .where(eq(canciones.artistaId, a.id));
    const escuchas = await this.metricas.escuchas(pistas.map((p) => p.id));
    return Promise.all(
      discos.map(async (l) => {
        const suyas = pistas.filter((p) => p.lanzamientoId === l.id);
        return {
          ...(await this.base(l)),
          canciones: suyas.length,
          listas: suyas.filter((p) => p.estado === 'lista').length,
          escuchas: suyas.reduce((s, p) => s + (escuchas.get(p.id) ?? 0), 0),
        };
      }),
    );
  }

  private async base(l: FilaLanzamiento) {
    return {
      id: l.id,
      titulo: l.titulo,
      tipo: l.tipo,
      estado: l.estado,
      fecha: l.fecha,
      publicarEn: l.publicarEn?.toISOString() ?? null,
      portadaUrl: await direccionDe(this.almacen, l.portadaUrl),
    };
  }

  async uno(usuarioId: string, id: string): Promise<LanzamientoEstudio> {
    const { l } = await this.lanzamiento(usuarioId, id);
    return this.completo(l);
  }

  private async completo(l: FilaLanzamiento): Promise<LanzamientoEstudio> {
    const pistas = await this.db
      .select()
      .from(canciones)
      .where(eq(canciones.lanzamientoId, l.id))
      .orderBy(asc(canciones.orden));
    const ids = pistas.map((c) => c.id);
    const hechoPor = ids.length
      ? await this.db
          .select()
          .from(creditos)
          .where(inArray(creditos.cancionId, ids))
          .orderBy(asc(creditos.orden))
      : [];
    const archivos = await this.medios.varios(
      pistas.flatMap((c) => c.medioId ?? []),
    );
    const escuchas = await this.metricas.escuchas(ids);
    return {
      ...(await this.base(l)),
      sinPortada: l.portadaUrl === SIN_PORTADA,
      canciones: await Promise.all(
        pistas.map(async (c): Promise<CancionEstudio> => {
          const m = c.medioId ? archivos.get(c.medioId) : undefined;
          return {
            id: c.id,
            medioId: c.medioId,
            archivo: m?.nombre ?? null,
            tamano: m?.tamano ?? null,
            titulo: c.titulo,
            slug: c.slug,
            // El avance de verdad lo sabe el medio; la canción solo guarda si quedó lista.
            estado: m?.estado ?? c.estado,
            error: m?.error ?? null,
            duracionSegundos: c.duracionSegundos,
            bpm: c.bpm,
            tonalidad: c.tonalidad,
            sinPerdida: c.sinPerdidaUrl !== null,
            explicito: c.explicito,
            explicitoFijo: c.explicitoFijo,
            retirada: c.oculta,
            historia: c.historia ?? '',
            avisos: c.avisos,
            creditos: hechoPor
              .filter((x) => x.cancionId === c.id)
              .map((x) => ({
                id: x.id,
                tipo: x.tipo,
                nombre: x.nombre,
                conPerfil: x.artistaId !== null,
                estado: x.estado,
              })),
            audioUrl: c.audioUrl
              ? await direccionDe(this.almacen, c.audioUrl)
              : null,
            escuchas: escuchas.get(c.id) ?? 0,
          };
        }),
      ),
    };
  }

  // --- Crear y editar ---

  /** El borrador nace al elegir los archivos: los datos se llenan mientras suben. */
  async crear(
    usuarioId: string,
    idsMedios: string[],
  ): Promise<LanzamientoEstudio> {
    const a = await this.perfiles.propio(usuarioId);
    const [total] = await this.db
      .select({ n: count() })
      .from(lanzamientos)
      .where(eq(lanzamientos.artistaId, a.id));
    if ((total?.n ?? 0) >= MAXIMO_LANZAMIENTOS)
      throw new ConflictException('Llegaste al máximo de lanzamientos.');
    const nuevo = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const archivos = this.enOrden(
        await this.medios.usar(tx, usuarioId, idsMedios, 'cancion'),
      );
      const id = crypto.randomUUID();
      const [l] = await tx
        .insert(lanzamientos)
        .values({
          id,
          artistaId: a.id,
          slug: `borrador-${id}`,
          titulo: tituloDelNombre(archivos[0]!.nombre),
          tipo: tipoPara(archivos.length),
          fecha: hoyEnColombia(),
        })
        .returning();
      await this.insertarCanciones(tx, l!, archivos, 0);
      return l!;
    });
    return this.uno(usuarioId, nuevo.id);
  }

  /** "01 - Intro", "02 - …": el número del nombre manda; si no hay, el orden elegido. */
  private enOrden(archivos: Medio[]): Medio[] {
    const numeros = archivos.map((m) => ordenDelNombre(m.nombre));
    if (numeros.some((n) => n === null)) return archivos;
    return archivos
      .map((m, i) => ({ m, n: numeros[i]! }))
      .sort((x, y) => x.n - y.n)
      .map((x) => x.m);
  }

  private async insertarCanciones(
    tx: BaseDatos,
    l: FilaLanzamiento,
    archivos: Medio[],
    desde: number,
  ): Promise<void> {
    for (const [i, m] of archivos.entries()) {
      const id = crypto.randomUUID();
      await tx.insert(canciones).values({
        id,
        artistaId: l.artistaId,
        lanzamientoId: l.id,
        slug: `borrador-${id}`,
        orden: desde + i + 1,
        titulo: tituloDelNombre(m.nombre),
        duracionSegundos: 1,
        medioId: m.id,
        estado: 'pendiente',
      });
      // La subida pudo terminar antes de crear el borrador.
      if (m.estado === 'lista') await this.audioListo(tx, m);
    }
  }

  async agregar(
    usuarioId: string,
    id: string,
    idsMedios: string[],
  ): Promise<LanzamientoEstudio> {
    const { l } = await this.lanzamiento(usuarioId, id);
    this.exigirBorrador(l);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const archivos = this.enOrden(
        await this.medios.usar(tx, usuarioId, idsMedios, 'cancion'),
      );
      const [fila] = await tx
        .select({ n: count(), ultimo: max(canciones.orden) })
        .from(canciones)
        .where(eq(canciones.lanzamientoId, id));
      const n = (fila?.n ?? 0) + archivos.length;
      if (n > CANCIONES_POR_TIPO.album.max)
        throw new BadRequestException(
          `Un álbum lleva máximo ${CANCIONES_POR_TIPO.album.max} canciones.`,
        );
      await this.insertarCanciones(tx, l, archivos, fila?.ultimo ?? 0);
      if (!cantidadValida(l.tipo, n))
        await tx
          .update(lanzamientos)
          .set({ tipo: tipoPara(n) })
          .where(eq(lanzamientos.id, id));
    });
    return this.uno(usuarioId, id);
  }

  private exigirBorrador(l: FilaLanzamiento): void {
    if (l.estado === 'publicado')
      throw new ConflictException(
        'Ya está publicado. Pásalo a borrador para cambiar sus canciones.',
      );
  }

  async editar(
    usuarioId: string,
    id: string,
    { portadaId, fecha, ...cambios }: EditarLanzamiento,
  ): Promise<LanzamientoEstudio> {
    const { l } = await this.lanzamiento(usuarioId, id);
    if (fecha && fecha > hoyEnColombia())
      throw new BadRequestException(
        'Esa fecha todavía no llega. Para publicar otro día, usa "Programar".',
      );
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const nuevos: Partial<FilaLanzamiento> = { ...cambios };
      if (fecha) Object.assign(nuevos, { fecha, fechaElegida: true });
      if (portadaId) {
        const [m] = await this.medios.usar(
          tx,
          usuarioId,
          [portadaId],
          'imagen',
          { listo: true },
        );
        nuevos.portadaId = m!.id;
        nuevos.portadaUrl = this.medios.clave(m!, 'imagen.webp');
        await this.medios.soltar(tx, [l.portadaId]);
      }
      if (cambios.tipo && l.estado !== 'borrador')
        this.exigirCantidad(cambios.tipo, await this.cuantas(tx, id));
      await tx.update(lanzamientos).set(nuevos).where(eq(lanzamientos.id, id));
    });
    return this.uno(usuarioId, id);
  }

  private async cuantas(db: BaseDatos, id: string): Promise<number> {
    const [fila] = await db
      .select({ n: count() })
      .from(canciones)
      .where(eq(canciones.lanzamientoId, id));
    return fila?.n ?? 0;
  }

  private exigirCantidad(tipo: TipoLanzamiento, n: number): void {
    if (cantidadValida(tipo, n)) return;
    const { min, max: maximo } = CANCIONES_POR_TIPO[tipo];
    throw new BadRequestException(
      `Un lanzamiento de tipo ${NOMBRES_TIPO_LANZAMIENTO[tipo]} lleva de ${min} a ${maximo} canciones, y este tiene ${n}. Cambia el tipo o las canciones.`,
    );
  }

  async ordenar(usuarioId: string, id: string, orden: string[]): Promise<void> {
    const { l } = await this.lanzamiento(usuarioId, id);
    this.exigirBorrador(l);
    await this.db.transaction(async (tx) => {
      const pistas = await tx
        .select({ id: canciones.id })
        .from(canciones)
        .where(eq(canciones.lanzamientoId, id));
      const suyas = new Set(pistas.map((p) => p.id));
      if (orden.length !== suyas.size || !orden.every((c) => suyas.has(c)))
        throw new BadRequestException(
          'El orden no coincide con las canciones.',
        );
      // Primero a números negativos: el orden es único dentro del lanzamiento.
      await tx
        .update(canciones)
        .set({ orden: sql`-${canciones.orden}` })
        .where(eq(canciones.lanzamientoId, id));
      for (const [i, cancionId] of orden.entries())
        await tx
          .update(canciones)
          .set({ orden: i + 1 })
          .where(eq(canciones.id, cancionId));
    });
  }

  async editarCancion(
    usuarioId: string,
    id: string,
    { silencio, historia, ...cambios }: EditarCancion,
  ): Promise<LanzamientoEstudio> {
    const { c, l } = await this.cancion(usuarioId, id);
    if (c.explicitoFijo && cambios.explicito === false)
      throw new ConflictException(
        'Moderación marcó esta canción como explícita: no se puede cambiar.',
      );
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const nuevos: Partial<FilaCancion> = { ...cambios };
      if (historia !== undefined) nuevos.historia = historia || null;
      if (silencio) {
        nuevos.avisos = c.avisos.filter((x) => !x.tipo.startsWith('silencio'));
        if (silencio === 'recortar') {
          this.exigirBorrador(l);
          if (!c.medioId) throw noExiste();
          await this.medios.reprocesar(tx, c.medioId, {
            recortarSilencio: true,
          });
          nuevos.estado = 'pendiente';
        }
      }
      if (Object.keys(nuevos).length)
        await tx.update(canciones).set(nuevos).where(eq(canciones.id, id));
    });
    return this.uno(usuarioId, l.id);
  }

  async borrarCancion(
    usuarioId: string,
    id: string,
  ): Promise<LanzamientoEstudio> {
    const { c, l } = await this.cancion(usuarioId, id);
    this.exigirBorrador(l);
    if ((await this.cuantas(this.db, l.id)) <= 1)
      throw new ConflictException(
        'Es la única canción. Si no la quieres, elimina el lanzamiento.',
      );
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      await tx.delete(canciones).where(eq(canciones.id, id));
      await this.medios.soltar(tx, [c.medioId]);
      // La portada venía dentro de ese archivo.
      if (c.medioId && l.portadaUrl.startsWith(`medios/${c.medioId}/`))
        await tx
          .update(lanzamientos)
          .set({ portadaUrl: SIN_PORTADA })
          .where(eq(lanzamientos.id, l.id));
    });
    return this.uno(usuarioId, l.id);
  }

  async borrar(usuarioId: string, id: string): Promise<void> {
    const { l } = await this.lanzamiento(usuarioId, id);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const pistas = await tx
        .select({ medioId: canciones.medioId })
        .from(canciones)
        .where(eq(canciones.lanzamientoId, id));
      await tx.delete(lanzamientos).where(eq(lanzamientos.id, id));
      await this.medios.soltar(tx, [
        l.portadaId,
        ...pistas.map((p) => p.medioId),
      ]);
    });
  }

  // --- Publicar ---

  async publicar(
    usuarioId: string,
    id: string,
    { versionDerechos, publicarEn }: PublicarLanzamiento,
    ip: string,
  ): Promise<LanzamientoEstudio> {
    const { a, l } = await this.lanzamiento(usuarioId, id);
    exigirVerificado(a);
    if (l.estado === 'publicado')
      throw new ConflictException('Este lanzamiento ya está publicado.');
    const cuando = publicarEn ? new Date(publicarEn) : null;
    if (
      cuando &&
      (cuando.getTime() <= Date.now() ||
        cuando.getTime() > Date.now() + PROGRAMAR_MAXIMO_MS)
    )
      throw new BadRequestException('Elige una fecha futura, máximo a un año.');
    const pistas = await this.db
      .select()
      .from(canciones)
      .where(eq(canciones.lanzamientoId, id));
    this.exigirCantidad(l.tipo, pistas.length);
    if (pistas.some((c) => c.estado !== 'lista'))
      throw new ConflictException(
        'Todavía estamos preparando el audio. Espera a que todas las canciones estén listas.',
      );
    await this.db
      .update(lanzamientos)
      .set({
        estado: 'programado',
        publicarEn: cuando ?? new Date(),
        derechos: {
          version: versionDerechos,
          texto: TEXTOS_DERECHOS[versionDerechos],
          fecha: new Date().toISOString(),
          ip,
        },
      })
      .where(eq(lanzamientos.id, id));
    if (!cuando) await this.sacar(id);
    return this.uno(usuarioId, id);
  }

  async aBorrador(usuarioId: string, id: string): Promise<LanzamientoEstudio> {
    const { l } = await this.lanzamiento(usuarioId, id);
    await this.db
      .update(lanzamientos)
      .set({ estado: 'borrador', publicarEn: null })
      .where(eq(lanzamientos.id, l.id));
    return this.uno(usuarioId, id);
  }

  /** Publica lo que ya toca y devuelve la hora del próximo, si hay alguno. */
  async publicarProgramados(ahora = new Date()): Promise<Date | null> {
    const enEspera = () =>
      this.db
        .select({ id: lanzamientos.id, cuando: lanzamientos.publicarEn })
        .from(lanzamientos)
        .innerJoin(artistas, eq(artistas.id, lanzamientos.artistaId))
        .where(
          and(
            eq(lanzamientos.estado, 'programado'),
            isNotNull(lanzamientos.publicarEn),
            eq(artistas.publico, true),
          ),
        )
        .orderBy(lanzamientos.publicarEn)
        .limit(50);
    const tocan = (await enEspera()).filter((l) => l.cuando! <= ahora);
    for (const { id } of tocan) await this.sacar(id);
    return (await enEspera())[0]?.cuando ?? null;
  }

  /** De programado a publicado, una sola vez aunque haya dos instancias. */
  private async sacar(id: string): Promise<void> {
    const sacado = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [l] = await tx
        .update(lanzamientos)
        .set({ estado: 'publicado', publicarEn: null })
        .where(
          and(eq(lanzamientos.id, id), eq(lanzamientos.estado, 'programado')),
        )
        .returning();
      if (!l) return null;
      const primeraVez = l.publicadoEn === null;
      const pistas = await tx
        .select()
        .from(canciones)
        .where(eq(canciones.lanzamientoId, id))
        .orderBy(asc(canciones.orden));
      if (primeraVez) {
        // La dirección se decide al publicar y ya no cambia: los enlaces compartidos sirven.
        await tx
          .update(lanzamientos)
          .set({
            publicadoEn: new Date(),
            fecha: l.fechaElegida ? l.fecha : hoyEnColombia(),
            slug: await this.slugLibre(tx, lanzamientos, l.artistaId, l.titulo),
          })
          .where(eq(lanzamientos.id, id));
      }
      for (const c of pistas)
        if (c.slug.startsWith('borrador-'))
          await tx
            .update(canciones)
            .set({
              slug: await this.slugLibre(tx, canciones, c.artistaId, c.titulo),
            })
            .where(eq(canciones.id, c.id));
      return primeraVez ? { l, pistas } : null;
    });
    if (!sacado) return;
    const { l, pistas } = sacado;
    await this.eventos.emitir('lanzamiento.publicado', {
      artistaId: l.artistaId,
      cancionId: pistas[0]!.id,
      titulo: l.titulo,
    });
    const porConfirmar = await this.db
      .select({ c: creditos, usuarioId: artistas.usuarioId })
      .from(creditos)
      .innerJoin(artistas, eq(artistas.id, creditos.artistaId))
      .where(
        and(
          inArray(
            creditos.cancionId,
            pistas.map((c) => c.id),
          ),
          eq(creditos.estado, 'pendiente'),
        ),
      );
    for (const { c, usuarioId } of porConfirmar)
      if (usuarioId)
        await this.eventos.emitir('credito.pedido', {
          usuarioId,
          artistaId: l.artistaId,
          detalle: `${NOMBRES_CREDITO[c.tipo]} · ${pistas.find((p) => p.id === c.cancionId)!.titulo}`,
        });
  }

  private async slugLibre(
    tx: BaseDatos,
    tabla: typeof lanzamientos | typeof canciones,
    artistaId: string,
    titulo: string,
  ): Promise<string> {
    const base = slugDe(titulo);
    const filas = await tx
      .select({ slug: tabla.slug })
      .from(tabla)
      .where(eq(tabla.artistaId, artistaId));
    const usados = new Set(filas.map((f) => f.slug));
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      if (!usados.has(slug)) return slug;
    }
  }

  // --- Lo que llega del worker ---

  private async audioListo(db: BaseDatos, m: Medio): Promise<void> {
    if (m.proposito !== 'cancion') return;
    const [fila] = await db
      .select({ c: canciones, l: lanzamientos })
      .from(canciones)
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .where(eq(canciones.medioId, m.id));
    if (!fila) return;
    const { c, l } = fila;
    if (m.estado !== 'lista') {
      await db
        .update(canciones)
        .set({ estado: m.estado })
        .where(eq(canciones.id, c.id));
      return;
    }
    const r = m.resultado as ResultadoAudio;
    const deArchivo = tituloDelNombre(m.nombre);
    const conTitulo = r.titulo && c.titulo === deArchivo;
    await db
      .update(canciones)
      .set({
        estado: 'lista',
        titulo: conTitulo ? r.titulo! : c.titulo,
        duracionSegundos: r.duracionSegundos,
        audioUrl: this.medios.clave(m, 'alta.m4a'),
        sinPerdidaUrl: this.medios.claveSi(m, 'sin-perdida.flac'),
        envolventeUrl: this.medios.claveSi(m, 'envolvente.json'),
        hls: r.hls,
        // Lo que la persona ya corrigió no se pisa.
        bpm: c.bpm ?? r.bpm,
        tonalidad: c.tonalidad ?? r.tonalidad,
        avisos: r.avisos,
      })
      .where(eq(canciones.id, c.id));
    const nuevos: Partial<FilaLanzamiento> = {};
    if (conTitulo && l.titulo === deArchivo) nuevos.titulo = r.titulo!;
    const portada = this.medios.claveSi(m, 'portada.webp');
    if (portada && l.portadaUrl === SIN_PORTADA) nuevos.portadaUrl = portada;
    if (Object.keys(nuevos).length)
      await db
        .update(lanzamientos)
        .set(nuevos)
        .where(eq(lanzamientos.id, l.id));
  }

  // --- Créditos ---

  async acreditar(
    usuarioId: string,
    cancionId: string,
    { tipo, artistaId, nombre }: NuevoCredito,
  ): Promise<LanzamientoEstudio> {
    const { a, c, l } = await this.cancion(usuarioId, cancionId);
    const otro = artistaId ? await this.perfiles.porId(artistaId) : null;
    if (artistaId && !otro?.publico && otro?.id !== a.id)
      throw new NotFoundException('No encontramos a esa persona.');
    const [fila] = await this.db
      .select({ n: count(), ultimo: max(creditos.orden) })
      .from(creditos)
      .where(eq(creditos.cancionId, cancionId));
    if ((fila?.n ?? 0) >= MAXIMO_CREDITOS)
      throw new ConflictException('Esta canción ya tiene muchos créditos.');
    if (artistaId) {
      const [repetido] = await this.db
        .select({ id: creditos.id })
        .from(creditos)
        .where(
          and(
            eq(creditos.cancionId, cancionId),
            eq(creditos.artistaId, artistaId),
            eq(creditos.tipo, tipo),
          ),
        );
      if (repetido) throw new ConflictException('Ese crédito ya está.');
    }
    // Quien tiene perfil confirma. Sin perfil se muestra solo el nombre, sin enlace.
    const pide = otro !== null && otro.id !== a.id;
    await this.db.insert(creditos).values({
      cancionId,
      orden: (fila?.ultimo ?? 0) + 1,
      tipo,
      nombre: otro?.nombre ?? nombre!,
      artistaId: otro?.id ?? null,
      estado: pide ? 'pendiente' : 'confirmado',
    });
    // En un borrador, el aviso sale al publicar.
    if (pide && otro.usuarioId && l.estado === 'publicado')
      await this.eventos.emitir('credito.pedido', {
        usuarioId: otro.usuarioId,
        artistaId: a.id,
        detalle: `${NOMBRES_CREDITO[tipo]} · ${c.titulo}`,
      });
    return this.uno(usuarioId, l.id);
  }

  async quitarCredito(
    usuarioId: string,
    id: string,
  ): Promise<LanzamientoEstudio> {
    const a = await this.perfiles.propio(usuarioId);
    const [fila] = await this.db
      .select({ lanzamientoId: canciones.lanzamientoId })
      .from(creditos)
      .innerJoin(canciones, eq(canciones.id, creditos.cancionId))
      .where(and(eq(creditos.id, id), eq(canciones.artistaId, a.id)));
    if (!fila) throw noExiste();
    await this.db.delete(creditos).where(eq(creditos.id, id));
    return this.uno(usuarioId, fila.lanzamientoId);
  }

  /** Los que otros le dieron, solo de música que ya salió. */
  async creditosRecibidos(usuarioId: string): Promise<CreditoRecibido[]> {
    const yo = await this.perfiles.propio(usuarioId);
    const filas = await this.db
      .select({ x: creditos, c: canciones, l: lanzamientos, a: artistas })
      .from(creditos)
      .innerJoin(canciones, eq(canciones.id, creditos.cancionId))
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .innerJoin(artistas, eq(artistas.id, canciones.artistaId))
      .where(
        and(
          eq(creditos.artistaId, yo.id),
          eq(canciones.oculta, false),
          ne(canciones.artistaId, yo.id),
          eq(lanzamientos.estado, 'publicado'),
          eq(artistas.publico, true),
        ),
      )
      .orderBy(desc(lanzamientos.fecha))
      .limit(200);
    return Promise.all(
      filas.map(async ({ x, c, l, a }) => ({
        id: x.id,
        tipo: x.tipo,
        estado: x.estado,
        cancion: c.titulo,
        portadaUrl: await direccionDe(this.almacen, l.portadaUrl),
        de: { nombre: a.nombre, slug: a.slug },
        ruta: `/${a.slug}/${c.slug}`,
      })),
    );
  }

  /** "Confirmar" o "No soy yo". Solo la persona acreditada, y puede cambiar de opinión. */
  async responderCredito(
    usuarioId: string,
    id: string,
    confirma: boolean,
  ): Promise<void> {
    const recibido = (await this.creditosRecibidos(usuarioId)).find(
      (x) => x.id === id,
    );
    if (!recibido) throw new NotFoundException('No encontramos ese crédito.');
    const yo = await this.perfiles.propio(usuarioId);
    await this.db
      .update(creditos)
      .set({ estado: confirma ? 'confirmado' : 'rechazado' })
      .where(and(eq(creditos.id, id), eq(creditos.artistaId, yo.id)));
    if (!confirma || recibido.estado === 'confirmado') return;
    const [dueno] = await this.db
      .select({ usuarioId: artistas.usuarioId })
      .from(artistas)
      .where(eq(artistas.slug, recibido.de.slug));
    if (dueno?.usuarioId)
      await this.eventos.emitir('credito.confirmado', {
        usuarioId: dueno.usuarioId,
        artistaId: yo.id,
        detalle: recibido.cancion,
      });
  }

  /** Título y portada de canciones propias, por id. */
  async datosDeCanciones(artistaId: string, ids: readonly string[]) {
    if (ids.length === 0) return new Map<string, never>();
    const filas = await this.db
      .select({
        id: canciones.id,
        titulo: canciones.titulo,
        portada: lanzamientos.portadaUrl,
      })
      .from(canciones)
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .where(
        and(
          eq(canciones.artistaId, artistaId),
          inArray(canciones.id, [...ids]),
        ),
      );
    return new Map(
      await Promise.all(
        filas.map(
          async (f) =>
            [
              f.id,
              {
                titulo: f.titulo,
                portadaUrl: await direccionDe(this.almacen, f.portada),
              },
            ] as const,
        ),
      ),
    );
  }

  // --- Para moderación ---

  async paraModerar(id: string): Promise<Moderable | null> {
    const [f] = await this.db
      .select({ c: canciones, l: lanzamientos, a: artistas })
      .from(canciones)
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .innerJoin(artistas, eq(artistas.id, canciones.artistaId))
      .where(eq(canciones.id, id));
    if (!f) return null;
    const { c, l, a } = f;
    return {
      autorId: a.usuarioId,
      titulo: `${c.titulo} · ${a.nombre}`,
      texto: c.historia ?? '',
      ruta: l.estado === 'publicado' ? `/${a.slug}/${c.slug}` : null,
      explicito: c.explicito,
      oculto: c.oculta,
      archivos: archivosDe(
        ['audio', c.audioUrl],
        ['imagen', l.portadaUrl === SIN_PORTADA ? null : l.portadaUrl],
      ),
      medios: sinNulos([c.medioId, l.portadaId]),
    };
  }

  async moderar(
    db: BaseDatos,
    id: string,
    { oculto, explicito }: { oculto?: boolean; explicito?: boolean },
  ): Promise<void> {
    await db
      .update(canciones)
      .set({
        ...(oculto === undefined ? {} : { oculta: oculto }),
        ...(explicito === undefined
          ? {}
          : { explicito, explicitoFijo: explicito }),
      })
      .where(eq(canciones.id, id));
  }

  /** Hasta cinco canciones con audio, para escuchar antes de verificar a quien las hizo. */
  async paraVerificar(artistaId: string) {
    return this.db
      .select({
        id: canciones.id,
        titulo: canciones.titulo,
        segundos: canciones.duracionSegundos,
        clave: canciones.audioUrl,
      })
      .from(canciones)
      .where(
        and(eq(canciones.artistaId, artistaId), ne(canciones.audioUrl, '')),
      )
      .orderBy(asc(canciones.orden))
      .limit(5);
  }

  /** Canción propia y ya publicada, para adjuntarla a una publicación. */
  async exigirPublicada(usuarioId: string, id: string): Promise<void> {
    const { c, l } = await this.cancion(usuarioId, id);
    if (l.estado !== 'publicado' || c.oculta)
      throw new ConflictException('Esa canción todavía no está publicada.');
  }
}
