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
import { listaDeCalidad, listaMaestra, type CalidadDeLista } from './hls.js';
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

/**
 * Lo único que sale al público: creadores verificados, música publicada, fechas
 * confirmadas, y nada que moderación haya retirado.
 */
const artistaPublico = eq(artistas.publico, true);
const cancionVisible = eq(canciones.oculta, false);
const discoPublico = eq(lanzamientos.estado, 'publicado');
const fechaConfirmada = eq(fechasConciertos.estado, 'confirmada');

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
      .where(and(inArray(artistas.id, [...new Set(ids)]), artistaPublico));
    return new Map(
      await Promise.all(
        filas.map(async (a) => [a.id, await this.resumen(a)] as const),
      ),
    );
  }

  /** Próximos conciertos de varios artistas, del más cercano al más lejano. */
  async proximasFechas(artistasIds: readonly string[], maximo: number) {
    if (artistasIds.length === 0) return [];
    const filas = await this.db
      .select({ f: fechasConciertos, a: artistas })
      .from(fechasConciertos)
      .innerJoin(artistas, eq(artistas.id, fechasConciertos.artistaId))
      .where(
        and(
          inArray(fechasConciertos.artistaId, [...artistasIds]),
          fechaConfirmada,
          artistaPublico,
        ),
      );
    return Promise.all(
      proximas(filas.map(({ f, a }) => ({ ...fechaPublica(f), a })))
        .slice(0, maximo)
        .map(async ({ a, ...f }) => ({ ...f, artista: await this.resumen(a) })),
    );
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
      .where(
        and(
          inArray(canciones.id, [...ids]),
          discoPublico,
          artistaPublico,
          cancionVisible,
        ),
      );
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
        and(
          inArray(canciones.lanzamientoId, [
            ...new Set(visibles.map((v) => v.l.id)),
          ]),
          cancionVisible,
        ),
      )
      .orderBy(asc(canciones.orden));
    const idsArtistas = [...new Set(visibles.map((v) => v.a.id))];
    const fechas = await this.db
      .select()
      .from(fechasConciertos)
      .where(
        and(inArray(fechasConciertos.artistaId, idsArtistas), fechaConfirmada),
      );

    const listas = await Promise.all(
      visibles.map(async ({ c, l, a }): Promise<CancionConContexto> => ({
        ...(await this.cancionPublica(c, lector)),
        portadaUrl: await direccionDe(this.almacen, l.portadaUrl),
        lanzamiento: {
          id: l.id,
          titulo: l.titulo,
          tipo: l.tipo,
          portadaUrl: await direccionDe(this.almacen, l.portadaUrl),
          pistas: pistas
            .filter(
              (p) => p.lanzamientoId === l.id && !seOculta(p.explicito, lector),
            )
            .map(({ id, duracionSegundos }) => ({ id, duracionSegundos })),
        },
        artista: await this.artistaParaReproductor(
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
      .where(and(eq(artistas.id, artistaId), artistaPublico));
    if (!a) return null;
    const fechas = await this.db
      .select()
      .from(fechasConciertos)
      .where(and(eq(fechasConciertos.artistaId, a.id), fechaConfirmada));
    const portadaUrl = await direccionDe(this.almacen, a.fotoUrl);
    const id = `nota-${audio.publicacionId}`;
    const { titulo, duracionSegundos } = audio;
    return {
      id,
      slug: 'nota',
      titulo,
      duracionSegundos,
      audioUrl: await direccionDe(this.almacen, audio.referencia),
      sinPerdidaUrl: null,
      hlsUrl: null,
      bloqueo: null,
      envolventeUrl: null,
      historia: null,
      explicito: audio.explicito,
      portadaUrl,
      lanzamiento: {
        id,
        titulo,
        tipo: 'sencillo',
        portadaUrl,
        pistas: [{ id, duracionSegundos }],
      },
      artista: await this.artistaParaReproductor(a, fechas),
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
      .where(
        and(artistaPublico, or(nombre.parecida, lugar.exacta, genero.exacta)),
      )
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
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .innerJoin(artistas, eq(artistas.id, canciones.artistaId))
      .where(
        and(
          titulo.parecida,
          cancionVisible,
          discoPublico,
          artistaPublico,
          lector.esMenor ? eq(canciones.explicito, false) : undefined,
        ),
      )
      .orderBy(titulo.orden, asc(canciones.titulo))
      .limit(20);
    return {
      artistas: await Promise.all(encontrados.map((e) => this.resumen(e.a))),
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
    // Quien espera la verificación (o fue retirado) ve su propio perfil. Nadie más.
    const verificado = a.publico;
    if (!verificado && (!lector.usuarioId || lector.usuarioId !== a.usuarioId))
      return null;
    const discos = await this.db
      .select()
      .from(lanzamientos)
      .where(and(eq(lanzamientos.artistaId, a.id), discoPublico))
      .orderBy(desc(lanzamientos.fecha), asc(lanzamientos.titulo))
      .limit(50);
    const pistas = (
      await this.db
        .select()
        .from(canciones)
        .where(
          and(
            inArray(
              canciones.lanzamientoId,
              discos.map((l) => l.id),
            ),
            cancionVisible,
          ),
        )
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
      .where(and(eq(fechasConciertos.artistaId, a.id), fechaConfirmada))
      .orderBy(asc(fechasConciertos.fecha))
      .limit(50);
    const portadas = new Map(
      await Promise.all(
        discos.map(
          async (l) =>
            [l.id, await direccionDe(this.almacen, l.portadaUrl)] as const,
        ),
      ),
    );
    return {
      ...(await this.resumen(a)),
      recibeFechas: a.recibeFechas,
      sinVerificar: !verificado,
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
          portadaUrl: portadas.get(l.id)!,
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
        and(
          eq(artistas.slug, artistaSlug),
          eq(canciones.slug, cancionSlug),
          cancionVisible,
          discoPublico,
          artistaPublico,
        ),
      );
    if (!fila) return null;
    const [cancion] = await this.cancionesConContexto([fila.id], lector);
    if (!cancion) return null;
    const hechoPor = await this.db
      .select({
        c: creditos,
        slug: artistas.slug,
        publico: artistas.publico,
      })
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
        .map(({ c, slug, publico }) => ({
          tipo: c.tipo,
          nombre: c.nombre,
          artistaSlug: c.estado === 'confirmado' && publico ? slug : null,
          pendiente: c.estado === 'pendiente',
        })),
    };
  }

  /** Direcciones nuevas para una canción cuya firma venció mientras estaba en la cola. */
  async audioFresco(id: string, lector: Lector): Promise<AudioFresco | null> {
    const c = await this.audible(id, lector);
    if (!c) return null;
    const { audioUrl, sinPerdidaUrl, hlsUrl } = await this.cancionPublica(
      c,
      lector,
    );
    return { audioUrl, sinPerdidaUrl, hlsUrl };
  }

  /** La canción, si es pública y a quien mira se le puede mencionar. */
  private async audible(
    id: string,
    lector: Lector,
  ): Promise<FilaCancion | null> {
    const [fila] = await this.db
      .select({ c: canciones })
      .from(canciones)
      .innerJoin(lanzamientos, eq(lanzamientos.id, canciones.lanzamientoId))
      .innerJoin(artistas, eq(artistas.id, canciones.artistaId))
      .where(
        and(eq(canciones.id, id), discoPublico, artistaPublico, cancionVisible),
      );
    return fila && !seOculta(fila.c.explicito, lector) ? fila.c : null;
  }

  /** Lista HLS de una calidad, con el archivo recién firmado. */
  async listaHls(
    id: string,
    calidad: CalidadDeLista,
    lector: Lector,
  ): Promise<string | null> {
    const c = await this.audible(id, lector);
    if (!c?.hls || bloqueoDe(c.explicito, lector)) return null;
    if (calidad === 'maestra') return listaMaestra(c.hls);
    const archivo = c.audioUrl.replace('alta.m4a', `hls-${calidad}.mp4`);
    return listaDeCalidad(c.hls[calidad], await this.almacen.firmar(archivo));
  }

  /** Para contar escuchas: de quién es la canción, si quien la oye puede oírla. */
  async duenoDeCancion(
    id: string,
    lector: Lector,
  ): Promise<{ artistaId: string; duracionSegundos: number } | null> {
    const c = await this.audible(id, lector);
    return c && !bloqueoDe(c.explicito, lector)
      ? { artistaId: c.artistaId, duracionSegundos: c.duracionSegundos }
      : null;
  }

  async explorar(
    { ciudad, genero }: FiltrosExplorar,
    lector: Lector,
  ): Promise<Explorar> {
    const opciones = await this.db
      .select({ ciudad: artistas.ciudad, generos: artistas.generos })
      .from(artistas)
      .where(artistaPublico);
    const alfabetico = (valores: string[]) =>
      [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'es'));

    const filtros: (SQL | undefined)[] = [
      artistaPublico,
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
      .leftJoin(
        lanzamientos,
        and(eq(lanzamientos.artistaId, artistas.id), discoPublico),
      )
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
          discoPublico,
          cancionVisible,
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
      artistas: await Promise.all(filas.map(({ a }) => this.resumen(a))),
      nuevos: await this.cancionesConContexto(
        primeras.map((p) => p.id),
        lector,
      ),
    };
  }

  // --- Piezas ---

  // Se nombra cada campo: así una columna nueva nunca se publica sin querer.
  private async resumen(a: FilaArtista): Promise<ResumenArtista> {
    return {
      id: a.id,
      slug: a.slug,
      nombre: a.nombre,
      ciudad: a.ciudad,
      generos: a.generos,
      roles: a.roles,
      fundador: a.fundador,
      esEjemplo: a.esEjemplo,
      fotoUrl: await direccionDe(this.almacen, a.fotoUrl),
      colores: a.colores,
    };
  }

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
      // Misma dirección de la web: la lista se arma en cada pedido.
      hlsUrl: bloqueo || !c.hls ? null : `/api/canciones/${c.id}/hls/maestra`,
      bloqueo,
      envolventeUrl:
        bloqueo || !c.envolventeUrl
          ? null
          : await direccionDe(this.almacen, c.envolventeUrl),
      historia: bloqueo ? null : c.historia,
      explicito: c.explicito,
    };
  }

  private async artistaParaReproductor(
    a: FilaArtista,
    fechas: FilaFecha[],
  ): Promise<CancionConContexto['artista']> {
    const [proxima] = proximas(fechas);
    return {
      ...(await this.resumen(a)),
      tema: a.tema,
      biografiaCorta: a.biografiaCorta,
      proximaFecha: proxima ? fechaPublica(proxima) : null,
    };
  }
}
