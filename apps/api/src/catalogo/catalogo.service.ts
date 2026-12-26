import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  max,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type {
  ArtistaPublico,
  AudioFresco,
  CancionConContexto,
  CancionPublica,
  Explorar,
  FechaPublica,
  FiltrosExplorar,
  PaginaCancion,
  ResumenArtista,
} from '@escena/tipos';
import { ALMACEN, direccionDe, type Almacen } from '../archivos/almacen.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { bloqueoDe, seOculta, type Lector } from '../comun/acceso/lector.js';
import { buscarEn } from '../comun/busqueda.js';
import {
  artistas,
  canciones,
  creditos,
  fechasConciertos,
  lanzamientos,
} from './tablas.js';

type FilaArtista = typeof artistas.$inferSelect;
type FilaCancion = typeof canciones.$inferSelect;
type FilaFecha = typeof fechasConciertos.$inferSelect;

// Se nombra cada campo: así una columna nueva nunca se publica sin querer.
const resumen = (a: FilaArtista): ResumenArtista => ({
  id: a.id,
  slug: a.slug,
  nombre: a.nombre,
  ciudad: a.ciudad,
  generos: a.generos,
  fundador: a.fundador,
  esEjemplo: a.esEjemplo,
  fotoUrl: a.fotoUrl,
  colores: a.colores,
});

const fechaPublica = (f: FilaFecha): FechaPublica => ({
  id: f.slug,
  fecha: f.fecha,
  lugar: f.lugar,
  ciudad: f.ciudad,
  boletasUrl: f.boletasUrl,
});

/** Las que no han pasado, de la más cercana a la más lejana. */
const proximas = <T extends { fecha: string }>(fechas: T[]): T[] =>
  fechas
    .filter((f) => Date.parse(f.fecha) >= Date.now())
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));

/** El módulo catálogo es dueño de artistas, lanzamientos, canciones, créditos y fechas. */
@Injectable()
export class CatalogoService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
  ) {}

  // --- Para otros módulos ---

  /** Si la dirección ya es de un artista. */
  async existeArtista(slug: string): Promise<boolean> {
    const [fila] = await this.db
      .select({ id: artistas.id })
      .from(artistas)
      .where(eq(artistas.slug, slug));
    return fila !== undefined;
  }

  /** El perfil de artista que maneja una cuenta, o null. */
  async artistaDeUsuario(usuarioId: string): Promise<string | null> {
    const [fila] = await this.db
      .select({ id: artistas.id })
      .from(artistas)
      .where(eq(artistas.usuarioId, usuarioId));
    return fila?.id ?? null;
  }

  /** La cuenta que maneja un artista, o null si nadie lo ha reclamado. */
  async usuarioDeArtista(artistaId: string): Promise<string | null> {
    const [fila] = await this.db
      .select({ usuarioId: artistas.usuarioId })
      .from(artistas)
      .where(eq(artistas.id, artistaId));
    return fila?.usuarioId ?? null;
  }

  async resumenes(
    ids: readonly string[],
  ): Promise<Map<string, ResumenArtista>> {
    if (ids.length === 0) return new Map();
    const filas = await this.db
      .select()
      .from(artistas)
      .where(inArray(artistas.id, [...new Set(ids)]));
    return new Map(filas.map((a) => [a.id, resumen(a)]));
  }

  /** Próximos conciertos de varios artistas, del más cercano al más lejano. */
  async proximasFechas(artistasIds: readonly string[], maximo: number) {
    if (artistasIds.length === 0) return [];
    const filas = await this.db
      .select({ f: fechasConciertos, a: artistas })
      .from(fechasConciertos)
      .innerJoin(artistas, eq(artistas.id, fechasConciertos.artistaId))
      .where(inArray(fechasConciertos.artistaId, [...artistasIds]));
    return proximas(
      filas.map(({ f, a }) => ({ ...fechaPublica(f), artista: resumen(a) })),
    ).slice(0, maximo);
  }

  /**
   * Canciones listas para sonar en cualquier parte, en el orden pedido. Las que quien
   * mira no puede ver (o ya no existen) no vienen.
   */
  async cancionesConContexto(
    ids: readonly string[],
    lector: Lector,
  ): Promise<CancionConContexto[]> {
    if (ids.length === 0) return [];
    const filas = await this.db
      .select({ c: canciones, l: lanzamientos, a: artistas })
      .from(canciones)
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .innerJoin(artistas, eq(artistas.id, canciones.artistaId))
      .where(inArray(canciones.id, [...ids]));
    const visibles = filas.filter(({ c }) => !seOculta(c.explicito, lector));
    if (visibles.length === 0) return [];

    const pistas = await this.db
      .select({
        id: canciones.id,
        duracionSegundos: canciones.duracionSegundos,
        lanzamientoId: canciones.lanzamientoId,
        explicito: canciones.explicito,
      })
      .from(canciones)
      .where(
        inArray(canciones.lanzamientoId, [
          ...new Set(visibles.map((v) => v.l.id)),
        ]),
      )
      .orderBy(asc(canciones.orden));
    const idsArtistas = [...new Set(visibles.map((v) => v.a.id))];
    const fechas = await this.db
      .select()
      .from(fechasConciertos)
      .where(inArray(fechasConciertos.artistaId, idsArtistas));

    const listas = await Promise.all(
      visibles.map(async ({ c, l, a }): Promise<CancionConContexto> => ({
        ...(await this.cancionPublica(c, lector)),
        portadaUrl: l.portadaUrl,
        lanzamiento: {
          id: l.id,
          titulo: l.titulo,
          tipo: l.tipo,
          portadaUrl: l.portadaUrl,
          pistas: pistas
            .filter(
              (p) => p.lanzamientoId === l.id && !seOculta(p.explicito, lector),
            )
            .map(({ id, duracionSegundos }) => ({ id, duracionSegundos })),
        },
        artista: this.artistaParaReproductor(
          a,
          fechas.filter((f) => f.artistaId === a.id),
        ),
        publicacionId: null,
      })),
    );
    const porId = new Map(listas.map((c) => [c.id, c]));
    return ids.flatMap((id) => porId.get(id) ?? []);
  }

  /** El audio propio de una publicación (nota de voz, demo) como si fuera un sencillo. */
  async audioDePublicacion(
    artistaId: string,
    audio: {
      publicacionId: string;
      titulo: string;
      referencia: string;
      duracionSegundos: number;
      explicito: boolean;
    },
  ): Promise<CancionConContexto | null> {
    const [a] = await this.db
      .select()
      .from(artistas)
      .where(eq(artistas.id, artistaId));
    if (!a) return null;
    const fechas = await this.db
      .select()
      .from(fechasConciertos)
      .where(eq(fechasConciertos.artistaId, a.id));
    const id = `nota-${audio.publicacionId}`;
    const { titulo, duracionSegundos } = audio;
    return {
      id,
      slug: 'nota',
      titulo,
      duracionSegundos,
      audioUrl: await direccionDe(this.almacen, audio.referencia),
      sinPerdidaUrl: null,
      bloqueo: null,
      envolventeUrl: null,
      historia: null,
      explicito: audio.explicito,
      portadaUrl: a.fotoUrl,
      lanzamiento: {
        id,
        titulo,
        tipo: 'sencillo',
        portadaUrl: a.fotoUrl,
        pistas: [{ id, duracionSegundos }],
      },
      artista: this.artistaParaReproductor(a, fechas),
      publicacionId: audio.publicacionId,
    };
  }

  async buscar(q: string, lector: Lector) {
    const nombre = buscarEn(artistas.nombre, q);
    // También por ciudad o género: "cúcuta", "bolero".
    const lugar = buscarEn(artistas.ciudad, q);
    const genero = buscarEn(sql`array_to_string(${artistas.generos}, ' ')`, q);
    const encontrados = await this.db
      .select({
        a: artistas,
        exacta: sql<boolean>`${nombre.exacta} or ${lugar.exacta} or ${genero.exacta}`,
        parecido: nombre.parecido,
      })
      .from(artistas)
      .where(or(nombre.parecida, lugar.exacta, genero.exacta))
      .orderBy(nombre.orden, asc(artistas.nombre))
      .limit(20);

    const titulo = buscarEn(canciones.titulo, q);
    const pistas = await this.db
      .select({
        id: canciones.id,
        titulo: canciones.titulo,
        explicito: canciones.explicito,
        exacta: titulo.exacta,
        parecido: titulo.parecido,
      })
      .from(canciones)
      .where(
        and(
          titulo.parecida,
          lector.esMenor ? eq(canciones.explicito, false) : undefined,
        ),
      )
      .orderBy(titulo.orden, asc(canciones.titulo))
      .limit(20);
    return {
      artistas: encontrados.map((e) => resumen(e.a)),
      canciones: await this.cancionesConContexto(
        pistas.map((p) => p.id),
        lector,
      ),
      hayExactos: [...encontrados, ...pistas].some((r) => r.exacta),
      /** Los nombres más parecidos, para "¿Quisiste decir…?". */
      parecidos: [
        ...encontrados.map((e) => ({
          texto: e.a.nombre,
          parecido: Number(e.parecido),
        })),
        ...pistas.map((p) => ({
          texto: p.titulo,
          parecido: Number(p.parecido),
        })),
      ],
    };
  }

  // --- Páginas públicas ---

  /** El perfil público, o null si no existe. El slug llega ya en minúsculas. */
  async buscarArtistaPorSlug(
    slug: string,
    lector: Lector,
  ): Promise<ArtistaPublico | null> {
    const [a] = await this.db
      .select()
      .from(artistas)
      .where(eq(artistas.slug, slug));
    if (!a) return null;
    const discos = await this.db
      .select()
      .from(lanzamientos)
      .where(eq(lanzamientos.artistaId, a.id))
      .orderBy(desc(lanzamientos.fecha), asc(lanzamientos.titulo))
      .limit(50);
    const pistas = (
      await this.db
        .select()
        .from(canciones)
        .where(eq(canciones.artistaId, a.id))
        .orderBy(asc(canciones.orden))
    ).filter((c) => !seOculta(c.explicito, lector));
    const publicas = await Promise.all(
      pistas.map(async (c) => ({
        lanzamientoId: c.lanzamientoId,
        cancion: await this.cancionPublica(c, lector),
      })),
    );
    const fechas = await this.db
      .select()
      .from(fechasConciertos)
      .where(eq(fechasConciertos.artistaId, a.id))
      .orderBy(asc(fechasConciertos.fecha))
      .limit(50);
    return {
      ...resumen(a),
      biografiaCorta: a.biografiaCorta,
      biografia: a.biografia,
      enlaces: a.enlaces,
      botonDinamico: a.botonDinamico,
      tema: a.tema,
      lanzamientos: discos
        .map((l) => ({
          id: l.id,
          titulo: l.titulo,
          tipo: l.tipo,
          fecha: l.fecha,
          portadaUrl: l.portadaUrl,
          canciones: publicas
            .filter((p) => p.lanzamientoId === l.id)
            .map((p) => p.cancion),
        }))
        // Un menor no ve los discos en los que todo es explícito.
        .filter((l) => l.canciones.length > 0),
      fechas: fechas.map(fechaPublica),
    };
  }

  async paginaCancion(
    artistaSlug: string,
    cancionSlug: string,
    lector: Lector,
  ): Promise<PaginaCancion | null> {
    const [fila] = await this.db
      .select({
        id: canciones.id,
        fecha: lanzamientos.fecha,
        enlaces: artistas.enlaces,
      })
      .from(canciones)
      .innerJoin(artistas, eq(artistas.id, canciones.artistaId))
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .where(
        and(eq(artistas.slug, artistaSlug), eq(canciones.slug, cancionSlug)),
      );
    if (!fila) return null;
    const [cancion] = await this.cancionesConContexto([fila.id], lector);
    if (!cancion) return null;
    const hechoPor = await this.db
      .select({ c: creditos, slug: artistas.slug })
      .from(creditos)
      .leftJoin(artistas, eq(artistas.id, creditos.artistaId))
      .where(eq(creditos.cancionId, fila.id))
      .orderBy(asc(creditos.orden))
      .limit(40);
    return {
      cancion,
      fecha: fila.fecha,
      enlaces: fila.enlaces,
      creditos: hechoPor
        // Quien dijo "No soy yo" no aparece.
        .filter(({ c }) => c.estado !== 'rechazado')
        .map(({ c, slug }) => ({
          tipo: c.tipo,
          nombre: c.nombre,
          artistaSlug: c.estado === 'confirmado' ? slug : null,
          pendiente: c.estado === 'pendiente',
        })),
    };
  }

  /** Direcciones nuevas para una canción cuya firma venció mientras estaba en la cola. */
  async audioFresco(id: string, lector: Lector): Promise<AudioFresco | null> {
    const [c] = await this.db
      .select()
      .from(canciones)
      .where(eq(canciones.id, id));
    if (!c || seOculta(c.explicito, lector)) return null;
    const { audioUrl, sinPerdidaUrl } = await this.cancionPublica(c, lector);
    return { audioUrl, sinPerdidaUrl };
  }

  async explorar(
    { ciudad, genero }: FiltrosExplorar,
    lector: Lector,
  ): Promise<Explorar> {
    const opciones = await this.db
      .select({ ciudad: artistas.ciudad, generos: artistas.generos })
      .from(artistas);
    const alfabetico = (valores: string[]) =>
      [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'es'));

    const filtros: (SQL | undefined)[] = [
      ciudad ? eq(artistas.ciudad, ciudad) : undefined,
      genero ? sql`${genero} = any(${artistas.generos})` : undefined,
    ];
    const donde = and(...filtros);
    const [total] = await this.db
      .select({ n: count() })
      .from(artistas)
      .where(donde);
    const ultimo = max(lanzamientos.fecha);
    // Primero, quienes sacaron música hace menos.
    const filas = await this.db
      .select({ a: artistas })
      .from(artistas)
      .leftJoin(lanzamientos, eq(lanzamientos.artistaId, artistas.id))
      .where(donde)
      .groupBy(artistas.id)
      .orderBy(sql`${ultimo} desc nulls last`, asc(artistas.nombre))
      .limit(60);

    const primeras = await this.db
      .selectDistinctOn([lanzamientos.fecha, lanzamientos.id], {
        id: canciones.id,
      })
      .from(lanzamientos)
      .innerJoin(artistas, eq(artistas.id, lanzamientos.artistaId))
      .innerJoin(canciones, eq(canciones.lanzamientoId, lanzamientos.id))
      .where(
        and(
          donde,
          lector.verExplicito ? undefined : eq(canciones.explicito, false),
        ),
      )
      .orderBy(
        desc(lanzamientos.fecha),
        desc(lanzamientos.id),
        asc(canciones.orden),
      )
      .limit(12);
    return {
      ciudades: alfabetico(opciones.map((o) => o.ciudad)).slice(0, 100),
      generos: alfabetico(opciones.flatMap((o) => o.generos)).slice(0, 100),
      total: total?.n ?? 0,
      artistas: filas.map(({ a }) => resumen(a)),
      nuevos: await this.cancionesConContexto(
        primeras.map((p) => p.id),
        lector,
      ),
    };
  }

  // --- Piezas ---

  /** Con bloqueo no salen el audio ni la historia, solo el título. */
  private async cancionPublica(
    c: FilaCancion,
    lector: Lector,
  ): Promise<CancionPublica> {
    const bloqueo = bloqueoDe(c.explicito, lector);
    return {
      id: c.id,
      slug: c.slug,
      titulo: c.titulo,
      duracionSegundos: c.duracionSegundos,
      audioUrl: bloqueo ? null : await direccionDe(this.almacen, c.audioUrl),
      sinPerdidaUrl:
        bloqueo || !c.sinPerdidaUrl
          ? null
          : await direccionDe(this.almacen, c.sinPerdidaUrl),
      bloqueo,
      envolventeUrl: bloqueo ? null : c.envolventeUrl,
      historia: bloqueo ? null : c.historia,
      explicito: c.explicito,
    };
  }

  private artistaParaReproductor(
    a: FilaArtista,
    fechas: FilaFecha[],
  ): CancionConContexto['artista'] {
    const [proxima] = proximas(fechas);
    return {
      ...resumen(a),
      tema: a.tema,
      biografiaCorta: a.biografiaCorta,
      proximaFecha: proxima ? fechaPublica(proxima) : null,
    };
  }
}
