import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, desc, eq, inArray, max, sql } from 'drizzle-orm';
import {
  MAXIMO_CANCIONES_PLAYLIST,
  MAXIMO_MARCAS,
  MAXIMO_PLAYLISTS,
  type CancionConContexto,
  type CrearPlaylist,
  type EditarPlaylist,
  type Playlist,
  type ResumenPlaylist,
} from '@escena/tipos';
import type { ConModeracion, Moderable } from '../comun/moderable.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import { buscarEn } from '../comun/busqueda.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { guardadas, playlists, playlistsCanciones } from './tablas.js';

type Fila = typeof playlists.$inferSelect;

const noExiste = () =>
  new NotFoundException('No encontramos esta playlist. Quizá es privada.');
const cancionNoExiste = () =>
  new NotFoundException('No encontramos esta canción.');

@Injectable()
export class ColeccionService implements ConModeracion {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
    private readonly directorio: DirectorioService,
  ) {}

  // --- Canciones guardadas ---

  async idsGuardadas(usuarioId: string): Promise<string[]> {
    const filas = await this.db
      .select({ id: guardadas.cancionId })
      .from(guardadas)
      .where(eq(guardadas.usuarioId, usuarioId))
      .orderBy(desc(guardadas.desde))
      .limit(MAXIMO_MARCAS);
    return filas.map((f) => f.id);
  }

  /** Las 200 más recientes: la pantalla no muestra más de una vez. */
  async listarGuardadas(lector: Lector): Promise<CancionConContexto[]> {
    const ids = await this.idsGuardadas(lector.usuarioId!);
    return this.catalogo.cancionesConContexto(ids.slice(0, 200), lector);
  }

  async guardar(lector: Lector, cancionId: string): Promise<void> {
    await this.exigirCancion(cancionId, lector);
    const usuarioId = lector.usuarioId!;
    const [total] = await this.db
      .select({ n: count() })
      .from(guardadas)
      .where(eq(guardadas.usuarioId, usuarioId));
    if ((total?.n ?? 0) >= MAXIMO_MARCAS)
      throw new ConflictException('Llegaste al máximo de canciones guardadas.');
    await this.db
      .insert(guardadas)
      .values({ usuarioId, cancionId })
      .onConflictDoNothing();
  }

  async quitarGuardada(lector: Lector, cancionId: string): Promise<void> {
    await this.db
      .delete(guardadas)
      .where(
        and(
          eq(guardadas.usuarioId, lector.usuarioId!),
          eq(guardadas.cancionId, cancionId),
        ),
      );
  }

  private async exigirCancion(id: string, lector: Lector): Promise<void> {
    const [cancion] = await this.catalogo.cancionesConContexto([id], lector);
    if (!cancion) throw cancionNoExiste();
  }

  // --- Playlists ---

  async misPlaylists(lector: Lector): Promise<ResumenPlaylist[]> {
    const filas = await this.db
      .select()
      .from(playlists)
      .where(eq(playlists.usuarioId, lector.usuarioId!))
      .orderBy(desc(playlists.actualizadaEn));
    return this.resumir(filas, lector);
  }

  /** Solo entre las públicas. */
  async buscarPublicas(q: string, lector: Lector) {
    const nombre = buscarEn(playlists.nombre, q);
    const filas = await this.db
      .select({
        p: playlists,
        exacta: nombre.exacta,
        parecido: nombre.parecido,
      })
      .from(playlists)
      .where(
        and(
          eq(playlists.publica, true),
          eq(playlists.oculta, false),
          nombre.parecida,
        ),
      )
      .orderBy(nombre.orden, asc(playlists.nombre))
      .limit(20);
    return {
      playlists: await this.resumir(
        filas.map((f) => f.p),
        lector,
      ),
      hayExactas: filas.some((f) => f.exacta),
    };
  }

  private async resumir(
    filas: Fila[],
    lector: Lector,
  ): Promise<ResumenPlaylist[]> {
    if (filas.length === 0) return [];
    const nombres = await this.directorio.nombres(
      filas.map((f) => f.usuarioId),
    );
    const contenido = await this.db
      .select()
      .from(playlistsCanciones)
      .where(
        inArray(
          playlistsCanciones.playlistId,
          filas.map((f) => f.id),
        ),
      )
      .orderBy(asc(playlistsCanciones.orden));
    const canciones = new Map(
      (
        await this.catalogo.cancionesConContexto(
          [...new Set(contenido.map((c) => c.cancionId))],
          lector,
        )
      ).map((c) => [c.id, c]),
    );
    return filas.flatMap((f) => {
      const autor = nombres.get(f.usuarioId);
      if (!autor) return [];
      return [
        armarResumen(
          f,
          autor,
          contenido
            .filter((c) => c.playlistId === f.id)
            .flatMap((c) => canciones.get(c.cancionId) ?? []),
        ),
      ];
    });
  }

  /** Una privada, para los demás, no existe: responde 404 y no 403. */
  async ver(id: string, lector: Lector): Promise<Playlist> {
    const [fila] = await this.db
      .select()
      .from(playlists)
      .where(eq(playlists.id, id));
    const mia = fila !== undefined && fila.usuarioId === lector.usuarioId;
    if (!fila || (!mia && (!fila.publica || fila.oculta))) throw noExiste();
    const autor = (await this.directorio.nombres([fila.usuarioId])).get(
      fila.usuarioId,
    );
    if (!autor) throw noExiste();
    const contenido = await this.db
      .select({ id: playlistsCanciones.cancionId })
      .from(playlistsCanciones)
      .where(eq(playlistsCanciones.playlistId, id))
      .orderBy(asc(playlistsCanciones.orden));
    const canciones = await this.catalogo.cancionesConContexto(
      contenido.map((c) => c.id),
      lector,
    );
    return {
      ...armarResumen(fila, autor, canciones),
      descripcion: fila.descripcion,
      mia,
      canciones,
    };
  }

  async crear(lector: Lector, datos: CrearPlaylist): Promise<{ id: string }> {
    this.exigirQuePuedaPublicar(datos.publica, lector);
    if (datos.cancionId) await this.exigirCancion(datos.cancionId, lector);
    const usuarioId = lector.usuarioId!;
    const [total] = await this.db
      .select({ n: count() })
      .from(playlists)
      .where(eq(playlists.usuarioId, usuarioId));
    if ((total?.n ?? 0) >= MAXIMO_PLAYLISTS)
      throw new ConflictException(
        `Puedes tener hasta ${MAXIMO_PLAYLISTS} playlists.`,
      );
    const { cancionId, ...fila } = datos;
    return this.db.transaction(async (tx) => {
      const [nueva] = await tx
        .insert(playlists)
        .values({ ...fila, usuarioId })
        .returning({ id: playlists.id });
      if (cancionId)
        await tx
          .insert(playlistsCanciones)
          .values({ playlistId: nueva!.id, cancionId, orden: 1 });
      return { id: nueva!.id };
    });
  }

  async editar(
    id: string,
    lector: Lector,
    cambios: EditarPlaylist,
  ): Promise<void> {
    await this.exigirMia(id, lector);
    this.exigirQuePuedaPublicar(cambios.publica ?? false, lector);
    await this.db
      .update(playlists)
      .set({ ...cambios, actualizadaEn: new Date() })
      .where(eq(playlists.id, id));
  }

  async borrar(id: string, lector: Lector): Promise<void> {
    await this.exigirMia(id, lector);
    await this.db.delete(playlists).where(eq(playlists.id, id));
  }

  async agregar(id: string, lector: Lector, cancionId: string): Promise<void> {
    await this.exigirMia(id, lector);
    await this.exigirCancion(cancionId, lector);
    await this.db.transaction(async (tx) => {
      // Se aparta la playlist: dos canciones a la vez no quedan con el mismo lugar.
      await tx
        .select({ id: playlists.id })
        .from(playlists)
        .where(eq(playlists.id, id))
        .for('update');
      const [estado] = await tx
        .select({ n: count(), ultimo: max(playlistsCanciones.orden) })
        .from(playlistsCanciones)
        .where(eq(playlistsCanciones.playlistId, id));
      if ((estado?.n ?? 0) >= MAXIMO_CANCIONES_PLAYLIST)
        throw new ConflictException(
          `Una playlist tiene hasta ${MAXIMO_CANCIONES_PLAYLIST} canciones.`,
        );
      await tx
        .insert(playlistsCanciones)
        .values({ playlistId: id, cancionId, orden: (estado?.ultimo ?? 0) + 1 })
        .onConflictDoNothing();
      await tx
        .update(playlists)
        .set({ actualizadaEn: new Date() })
        .where(eq(playlists.id, id));
    });
  }

  async quitar(id: string, lector: Lector, cancionId: string): Promise<void> {
    await this.exigirMia(id, lector);
    await this.db
      .delete(playlistsCanciones)
      .where(
        and(
          eq(playlistsCanciones.playlistId, id),
          eq(playlistsCanciones.cancionId, cancionId),
        ),
      );
  }

  /** Las que no vengan en la lista (por ejemplo, agregadas en otro equipo) van al final. */
  async ordenar(
    id: string,
    lector: Lector,
    canciones: string[],
  ): Promise<void> {
    await this.exigirMia(id, lector);
    const lugar = sql.join(
      canciones.map((c, i) => sql`when ${c}::uuid then ${i + 1}::int`),
      sql` `,
    );
    await this.db
      .update(playlistsCanciones)
      .set({
        orden: sql`case ${playlistsCanciones.cancionId} ${lugar} else ${canciones.length}::int + ${playlistsCanciones.orden} end`,
      })
      .where(eq(playlistsCanciones.playlistId, id));
  }

  /** De otra persona: 403 si es pública (ya sabe que existe), 404 si es privada. */
  private async exigirMia(id: string, lector: Lector): Promise<void> {
    const [fila] = await this.db
      .select({ usuarioId: playlists.usuarioId, publica: playlists.publica })
      .from(playlists)
      .where(eq(playlists.id, id));
    if (fila?.usuarioId === lector.usuarioId && fila) return;
    if (fila?.publica) throw new ForbiddenException();
    throw noExiste();
  }

  /** Decidido el 25 de diciembre de 2026: las playlists de menores son privadas. */
  private exigirQuePuedaPublicar(publica: boolean, lector: Lector): void {
    if (publica && lector.esMenor)
      throw new ForbiddenException(
        'Hasta los 18 años, tus playlists son privadas.',
      );
  }

  /** Para moderación: solo se reportan las que otros pueden ver. */
  async existePublica(id: string): Promise<boolean> {
    const [fila] = await this.db
      .select({ publica: playlists.publica, oculta: playlists.oculta })
      .from(playlists)
      .where(eq(playlists.id, id));
    return fila?.publica === true && !fila.oculta;
  }

  async paraModerar(id: string): Promise<Moderable | null> {
    const [p] = await this.db
      .select()
      .from(playlists)
      .where(eq(playlists.id, id));
    return p
      ? {
          autorId: p.usuarioId,
          titulo: p.nombre,
          texto: p.descripcion,
          ruta: p.publica ? `/playlists/${p.id}` : null,
          explicito: false,
          oculto: p.oculta,
          archivos: [],
          medios: [],
        }
      : null;
  }

  async moderar(
    db: BaseDatos,
    id: string,
    { oculto }: { oculto?: boolean },
  ): Promise<void> {
    if (oculto !== undefined)
      await db
        .update(playlists)
        .set({ oculta: oculto })
        .where(eq(playlists.id, id));
  }

  async misDatos(usuarioId: string) {
    const guardo = await this.db
      .select()
      .from(guardadas)
      .where(eq(guardadas.usuarioId, usuarioId));
    const mias = await this.db
      .select()
      .from(playlists)
      .where(eq(playlists.usuarioId, usuarioId));
    const contenido = mias.length
      ? await this.db
          .select()
          .from(playlistsCanciones)
          .where(
            inArray(
              playlistsCanciones.playlistId,
              mias.map((p) => p.id),
            ),
          )
          .orderBy(asc(playlistsCanciones.orden))
      : [];
    const canciones = new Map(
      (
        await this.catalogo.cancionesConContexto(
          [...new Set([...guardo, ...contenido].map((c) => c.cancionId))],
          // Son sus propios datos: solo el título, sin importar los filtros.
          { usuarioId, esMenor: false, verExplicito: false },
        )
      ).map((c) => [c.id, `${c.titulo} · ${c.artista.nombre}`]),
    );
    return {
      cancionesGuardadas: guardo.map((g) => ({
        cancion: canciones.get(g.cancionId),
        desde: g.desde,
      })),
      playlists: mias.map((p) => ({
        nombre: p.nombre,
        descripcion: p.descripcion,
        publica: p.publica,
        creadaEn: p.creadaEn,
        canciones: contenido
          .filter((c) => c.playlistId === p.id)
          .map((c) => canciones.get(c.cancionId)),
      })),
    };
  }
}

function armarResumen(
  { id, nombre, publica }: Fila,
  autor: string,
  canciones: CancionConContexto[],
): ResumenPlaylist {
  return {
    id,
    nombre,
    publica,
    autor,
    cantidad: canciones.length,
    portadas: [...new Set(canciones.map((c) => c.portadaUrl))].slice(0, 4),
  };
}
