import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import type {
  Notificacion,
  PaginaNotificaciones,
  TipoNotificacion,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import { antesDe, cortar } from '../comun/paginas.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import {
  comentarios,
  notificaciones,
  publicaciones,
  seguidos,
} from './tablas.js';

const POR_PAGINA = 20;
const RUTAS_ESTUDIO: Partial<Record<TipoNotificacion, string>> = {
  credito: '/estudio/musica/creditos',
  'credito-confirmado': '/estudio/musica',
  'creador-verificado': '/estudio',
};

const recortar = (texto: string, maximo = 80): string | null => {
  const linea = texto.replace(/\s+/g, ' ').trim();
  if (!linea) return null;
  const letras = Array.from(linea);
  return letras.length <= maximo
    ? linea
    : `${letras
        .slice(0, maximo - 1)
        .join('')
        .trimEnd()}…`;
};

/** Le avisa a todos los que siguen a un artista, con una sola instrucción. */
export async function avisarSeguidores(
  db: BaseDatos,
  aviso: {
    artistaId: string;
    tipo: Extract<TipoNotificacion, 'publicacion' | 'lanzamiento' | 'fecha'>;
    publicacionId?: string;
    cancionId?: string;
    detalle?: string;
    fecha?: Date;
  },
): Promise<void> {
  const { artistaId, tipo, publicacionId, cancionId, detalle } = aviso;
  const fecha = (aviso.fecha ?? new Date()).toISOString();
  await db.insert(notificaciones).select(
    db
      .select({
        id: sql<string>`gen_random_uuid()`.as('id'),
        usuarioId: seguidos.usuarioId,
        tipo: sql<TipoNotificacion>`${tipo}::text`.as('tipo'),
        fecha: sql<Date>`${fecha}::timestamptz`.as('fecha'),
        leida: sql<boolean>`false`.as('leida'),
        artistaId: seguidos.artistaId,
        autorId: sql<string | null>`null::uuid`.as('autor_id'),
        publicacionId: sql<string | null>`${publicacionId ?? null}::uuid`.as(
          'publicacion_id',
        ),
        comentarioId: sql<string | null>`null::uuid`.as('comentario_id'),
        cancionId: sql<string | null>`${cancionId ?? null}::uuid`.as(
          'cancion_id',
        ),
        detalle: sql<string | null>`${detalle ?? null}::text`.as('detalle'),
      })
      .from(seguidos)
      .where(eq(seguidos.artistaId, artistaId)),
  );
}

@Injectable()
export class NotificacionesService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
    private readonly directorio: DirectorioService,
  ) {}

  /** Avisa a quien le respondieron y al artista de la publicación; nunca a uno mismo. */
  async comentarioNuevo(c: {
    comentarioId: string;
    publicacionId: string;
    autorId: string;
    respondeA: string | null;
    cuentaArtista: string | null;
  }): Promise<void> {
    const avisos = new Map<string, TipoNotificacion>();
    if (c.cuentaArtista) avisos.set(c.cuentaArtista, 'comentario');
    if (c.respondeA) avisos.set(c.respondeA, 'respuesta');
    avisos.delete(c.autorId);
    if (avisos.size === 0) return;
    await this.db.insert(notificaciones).values(
      [...avisos].map(([usuarioId, tipo]) => ({
        usuarioId,
        tipo,
        autorId: c.autorId,
        publicacionId: c.publicacionId,
        comentarioId: c.comentarioId,
      })),
    );
  }

  /** Avisos para una sola persona que llegan de otros módulos. */
  async avisar(aviso: {
    usuarioId: string;
    tipo: Extract<
      TipoNotificacion,
      | 'credito'
      | 'credito-confirmado'
      | 'solicitud-fecha'
      | 'creador-verificado'
    >;
    artistaId?: string;
    autorId?: string;
    detalle?: string;
  }): Promise<void> {
    await this.db.insert(notificaciones).values(aviso);
  }

  async listar(lector: Lector, antes?: string): Promise<PaginaNotificaciones> {
    const filas = await this.db
      .select({
        n: notificaciones,
        p: {
          texto: publicaciones.texto,
          explicita: publicaciones.explicita,
          artistaId: publicaciones.artistaId,
        },
        comentario: comentarios.texto,
      })
      .from(notificaciones)
      .leftJoin(
        publicaciones,
        eq(publicaciones.id, notificaciones.publicacionId),
      )
      .leftJoin(comentarios, eq(comentarios.id, notificaciones.comentarioId))
      .where(
        and(
          eq(notificaciones.usuarioId, lector.usuarioId!),
          antesDe(antes, notificaciones.fecha, notificaciones.id),
        ),
      )
      .orderBy(desc(notificaciones.fecha), desc(notificaciones.id))
      .limit(POR_PAGINA + 1);
    const { filas: visibles, siguiente } = cortar(
      filas.map((f) => ({ ...f, fecha: f.n.fecha, id: f.n.id })),
      POR_PAGINA,
    );
    const artistas = await this.catalogo.resumenes(
      visibles.flatMap((f) => [
        ...(f.n.artistaId ? [f.n.artistaId] : []),
        ...(f.p ? [f.p.artistaId] : []),
      ]),
    );
    const nombres = await this.directorio.nombres(
      visibles.flatMap((f) => f.n.autorId ?? []),
    );
    const canciones = new Map(
      (
        await this.catalogo.cancionesConContexto(
          visibles.flatMap((f) => f.n.cancionId ?? []),
          lector,
        )
      ).map((c) => [c.id, c]),
    );
    const elementos = await Promise.all(
      visibles.map(async ({ n, p, comentario }) => {
        const base = {
          id: n.id,
          tipo: n.tipo,
          fecha: n.fecha.toISOString(),
          leida: n.leida,
        };
        const artista = n.artistaId ? artistas.get(n.artistaId) : undefined;
        if (n.tipo === 'respuesta' || n.tipo === 'comentario') {
          const nombre = n.autorId ? nombres.get(n.autorId) : undefined;
          if (!nombre || !p || comentario === null) return null;
          const dueno = await this.catalogo.usuarioDeArtista(p.artistaId);
          return {
            ...base,
            quien:
              n.autorId === dueno
                ? (artistas.get(p.artistaId)?.nombre ?? nombre)
                : nombre,
            detalle: recortar(comentario),
            ruta: `/publicaciones/${n.publicacionId}`,
          };
        }
        if (n.tipo === 'solicitud-fecha') {
          const nombre = n.autorId ? nombres.get(n.autorId) : undefined;
          return nombre
            ? {
                ...base,
                quien: nombre,
                detalle: n.detalle,
                ruta: '/estudio/agenda',
              }
            : null;
        }
        if (!artista) return null;
        const deEstudio = RUTAS_ESTUDIO[n.tipo];
        if (deEstudio)
          return {
            ...base,
            quien: artista.nombre,
            detalle: n.detalle,
            ruta: deEstudio,
          };
        if (n.tipo === 'publicacion') {
          // De algo explícito no se adelanta el texto, y a un menor no se le avisa.
          if (!p || (p.explicita && lector.esMenor)) return null;
          return {
            ...base,
            quien: artista.nombre,
            detalle: p.explicita ? null : recortar(p.texto),
            ruta: `/publicaciones/${n.publicacionId}`,
          };
        }
        if (n.tipo === 'lanzamiento') {
          const cancion = n.cancionId ? canciones.get(n.cancionId) : undefined;
          if (!cancion) return null;
          return {
            ...base,
            quien: artista.nombre,
            detalle: n.detalle,
            ruta: `/${artista.slug}/${cancion.slug}`,
          };
        }
        return {
          ...base,
          quien: artista.nombre,
          detalle: n.detalle,
          ruta: `/${artista.slug}`,
        };
      }),
    );
    return {
      elementos: elementos.filter((e): e is Notificacion => e !== null),
      siguiente,
    };
  }

  async sinLeer(lector: Lector): Promise<number> {
    const [fila] = await this.db
      .select({ n: count() })
      .from(notificaciones)
      .leftJoin(
        publicaciones,
        eq(publicaciones.id, notificaciones.publicacionId),
      )
      .where(
        and(
          eq(notificaciones.usuarioId, lector.usuarioId!),
          eq(notificaciones.leida, false),
          lector.esMenor
            ? sql`${publicaciones.explicita} is not true`
            : undefined,
        ),
      );
    return fila?.n ?? 0;
  }

  /** Con id, solo esa (si es suya); sin id, todas. */
  async marcarLeidas(lector: Lector, id?: string): Promise<void> {
    await this.db
      .update(notificaciones)
      .set({ leida: true })
      .where(
        and(
          eq(notificaciones.usuarioId, lector.usuarioId!),
          eq(notificaciones.leida, false),
          id ? inArray(notificaciones.id, [id]) : undefined,
        ),
      );
  }
}
