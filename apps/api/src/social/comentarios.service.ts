import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import type {
  Comentario,
  ComentarioBase,
  NuevoComentario,
  PaginaComentarios,
} from '@escena/tipos';
import type { ConModeracion, Moderable } from '../comun/moderable.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { antesDe, cortar } from '../comun/paginas.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { NotificacionesService } from './notificaciones.service.js';
import { PublicacionesService } from './publicaciones.service.js';
import {
  comentarios,
  notificaciones,
  reaccionesComentarios,
} from './tablas.js';

type Fila = typeof comentarios.$inferSelect;
const POR_PAGINA = 20;
const LIMITE_COMENTAR: Regla = { maximo: 20, minutos: 10 };

const noExiste = () =>
  new NotFoundException('No encontramos este comentario. Quizá lo borraron.');

@Injectable()
export class ComentariosService implements ConModeracion {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
    private readonly directorio: DirectorioService,
    private readonly publicaciones: PublicacionesService,
    private readonly notificaciones: NotificacionesService,
    private readonly limites: Limites,
  ) {}

  /** Los más nuevos primero; dentro de cada uno, las respuestas en orden de conversación. */
  async listar(
    publicacionId: string,
    lector: Lector,
    antes?: string,
  ): Promise<PaginaComentarios> {
    const publicacion = await this.publicaciones.exigirVisible(
      publicacionId,
      lector,
    );
    const filas = await this.db
      .select()
      .from(comentarios)
      .where(
        and(
          eq(comentarios.publicacionId, publicacionId),
          isNull(comentarios.respuestaA),
          eq(comentarios.oculto, false),
          antesDe(antes, comentarios.fecha, comentarios.id),
        ),
      )
      .orderBy(desc(comentarios.fecha), desc(comentarios.id))
      .limit(POR_PAGINA + 1);
    const { filas: raices, siguiente } = cortar(filas, POR_PAGINA);
    const respuestas = raices.length
      ? await this.db
          .select()
          .from(comentarios)
          .where(
            and(
              inArray(
                comentarios.respuestaA,
                raices.map((r) => r.id),
              ),
              eq(comentarios.oculto, false),
            ),
          )
          .orderBy(asc(comentarios.fecha), asc(comentarios.id))
      : [];
    const completos = await this.completar(
      [...raices, ...respuestas],
      publicacion.artistaId,
      lector,
    );
    return {
      elementos: raices.flatMap((r): Comentario[] => {
        const base = completos.get(r.id);
        if (!base) return [];
        return [
          {
            ...base,
            respuestas: respuestas
              .filter((x) => x.respuestaA === r.id)
              .flatMap((x) => completos.get(x.id) ?? []),
          },
        ];
      }),
      siguiente,
    };
  }

  /** Quien tiene la cuenta bloqueada o pendiente no aparece. */
  private async completar(
    filas: Fila[],
    artistaId: string,
    lector: Lector,
  ): Promise<Map<string, ComentarioBase>> {
    if (filas.length === 0) return new Map();
    const ids = filas.map((f) => f.id);
    const nombres = await this.directorio.nombres(
      filas.map((f) => f.usuarioId),
    );
    const cuentaArtista = await this.catalogo.usuarioDeArtista(artistaId);
    const artista = (await this.catalogo.resumenes([artistaId])).get(artistaId);
    const reacciones = new Map(
      (
        await this.db
          .select({ id: reaccionesComentarios.comentarioId, n: count() })
          .from(reaccionesComentarios)
          .where(inArray(reaccionesComentarios.comentarioId, ids))
          .groupBy(reaccionesComentarios.comentarioId)
      ).map((f) => [f.id, f.n]),
    );
    const mias = new Set(
      lector.usuarioId
        ? (
            await this.db
              .select({ id: reaccionesComentarios.comentarioId })
              .from(reaccionesComentarios)
              .where(
                and(
                  eq(reaccionesComentarios.usuarioId, lector.usuarioId),
                  inArray(reaccionesComentarios.comentarioId, ids),
                ),
              )
          ).map((f) => f.id)
        : [],
    );
    return new Map(
      filas.flatMap((f): [string, ComentarioBase][] => {
        const nombre = nombres.get(f.usuarioId);
        if (!nombre) return [];
        const esArtista = f.usuarioId === cuentaArtista;
        return [
          [
            f.id,
            {
              id: f.id,
              texto: f.texto,
              fecha: f.fecha.toISOString(),
              autor: {
                nombre: esArtista ? (artista?.nombre ?? nombre) : nombre,
                esArtista,
              },
              reacciones: reacciones.get(f.id) ?? 0,
              miReaccion: mias.has(f.id),
              mio: f.usuarioId === lector.usuarioId,
            },
          ],
        ];
      }),
    );
  }

  async crear(
    publicacionId: string,
    lector: Lector,
    { texto, respuestaA }: NuevoComentario,
  ): Promise<ComentarioBase> {
    const usuarioId = lector.usuarioId!;
    const publicacion = await this.publicaciones.exigirVisible(
      publicacionId,
      lector,
    );
    await this.limites.exigir('comentar', usuarioId, LIMITE_COMENTAR);
    let original: Fila | undefined;
    let raiz: string | null = null;
    if (respuestaA) {
      original = await this.buscar(respuestaA);
      // El comentario tiene que ser de esta misma publicación.
      if (original?.publicacionId !== publicacionId) throw noExiste();
      // Responder a una respuesta la deja en la misma conversación: un solo nivel.
      raiz = original.respuestaA ?? original.id;
    }
    const [fila] = await this.db
      .insert(comentarios)
      .values({ publicacionId, usuarioId, texto, respuestaA: raiz })
      .returning();
    await this.notificaciones.comentarioNuevo({
      comentarioId: fila!.id,
      publicacionId,
      autorId: usuarioId,
      respondeA: original?.usuarioId ?? null,
      cuentaArtista: await this.catalogo.usuarioDeArtista(
        publicacion.artistaId,
      ),
    });
    return (await this.completar([fila!], publicacion.artistaId, lector)).get(
      fila!.id,
    )!;
  }

  private async buscar(id: string): Promise<Fila | undefined> {
    const [fila] = await this.db
      .select()
      .from(comentarios)
      .where(and(eq(comentarios.id, id), eq(comentarios.oculto, false)));
    return fila;
  }

  /** El comentario, si quien mira puede ver la publicación donde está. */
  private async exigirVisible(id: string, lector: Lector): Promise<Fila> {
    const fila = await this.buscar(id);
    if (!fila) throw noExiste();
    await this.publicaciones.exigirVisible(fila.publicacionId, lector);
    return fila;
  }

  /** Solo quien lo escribió. */
  async borrar(id: string, lector: Lector): Promise<void> {
    const fila = await this.exigirVisible(id, lector);
    if (fila.usuarioId !== lector.usuarioId) throw new ForbiddenException();
    await this.db.delete(comentarios).where(eq(comentarios.id, id));
  }

  async reaccionar(id: string, lector: Lector, activa: boolean): Promise<void> {
    await this.exigirVisible(id, lector);
    const usuarioId = lector.usuarioId!;
    if (activa)
      await this.db
        .insert(reaccionesComentarios)
        .values({ usuarioId, comentarioId: id })
        .onConflictDoNothing();
    else
      await this.db
        .delete(reaccionesComentarios)
        .where(
          and(
            eq(reaccionesComentarios.usuarioId, usuarioId),
            eq(reaccionesComentarios.comentarioId, id),
          ),
        );
  }

  /** Para moderación. */
  async existe(id: string, lector: Lector): Promise<boolean> {
    const fila = await this.buscar(id);
    return (
      fila !== undefined &&
      (await this.publicaciones.existe(fila.publicacionId, lector))
    );
  }

  async paraModerar(id: string): Promise<Moderable | null> {
    const [c] = await this.db
      .select()
      .from(comentarios)
      .where(eq(comentarios.id, id));
    return c
      ? {
          autorId: c.usuarioId,
          titulo: 'Comentario',
          texto: c.texto,
          ruta: `/publicaciones/${c.publicacionId}`,
          explicito: false,
          oculto: c.oculto,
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
    if (oculto === undefined) return;
    await db.update(comentarios).set({ oculto }).where(eq(comentarios.id, id));
    // El aviso de "te respondieron" muestra el texto.
    if (oculto)
      await db
        .delete(notificaciones)
        .where(eq(notificaciones.comentarioId, id));
  }
}
