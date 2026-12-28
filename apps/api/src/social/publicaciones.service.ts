import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, count, desc, eq, inArray, type SQL } from 'drizzle-orm';
import type {
  NuevaPublicacion,
  PaginaPublicaciones,
  Publicacion,
} from '@escena/tipos';
import { ALMACEN, direccionDe, type Almacen } from '../archivos/almacen.js';
import {
  archivosDe,
  sinNulos,
  type ConModeracion,
  type Moderable,
} from '../comun/moderable.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { MusicaService } from '../catalogo/musica.service.js';
import { exigirVerificado, PerfilService } from '../catalogo/perfil.service.js';
import { bloqueoDe, seOculta, type Lector } from '../comun/acceso/lector.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { antesDe, cortar } from '../comun/paginas.js';
import { MediosService } from '../medios/medios.service.js';
import { avisarSeguidores } from './notificaciones.service.js';
import {
  comentarios,
  notificaciones,
  publicaciones,
  reaccionesPublicaciones,
  seguidos,
} from './tablas.js';

type Fila = typeof publicaciones.$inferSelect;
const POR_PAGINA = 10;
const LIMITE_PUBLICAR: Regla = { maximo: 30, minutos: 24 * 60 };

export const publicacionNoExiste = () =>
  new NotFoundException('No encontramos esta publicación.');

@Injectable()
export class PublicacionesService implements ConModeracion {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
    private readonly catalogo: CatalogoService,
    private readonly perfiles: PerfilService,
    private readonly musica: MusicaService,
    private readonly medios: MediosService,
    private readonly limites: Limites,
  ) {}

  /** Inicio: solo artistas que sigue, de lo más nuevo a lo más viejo. Nada más. */
  inicio(lector: Lector, antes?: string): Promise<PaginaPublicaciones> {
    const queSigue = this.db
      .select({ id: seguidos.artistaId })
      .from(seguidos)
      .where(eq(seguidos.usuarioId, lector.usuarioId!));
    return this.pagina(
      inArray(publicaciones.artistaId, queSigue),
      lector,
      antes,
    );
  }

  deArtista(
    artistaId: string,
    lector: Lector,
    antes?: string,
  ): Promise<PaginaPublicaciones> {
    return this.pagina(eq(publicaciones.artistaId, artistaId), lector, antes);
  }

  private async pagina(
    donde: SQL,
    lector: Lector,
    antes?: string,
  ): Promise<PaginaPublicaciones> {
    const filas = await this.db
      .select()
      .from(publicaciones)
      .where(
        and(
          donde,
          eq(publicaciones.oculta, false),
          antesDe(antes, publicaciones.fecha, publicaciones.id),
          lector.esMenor ? eq(publicaciones.explicita, false) : undefined,
        ),
      )
      .orderBy(desc(publicaciones.fecha), desc(publicaciones.id))
      .limit(POR_PAGINA + 1);
    const { filas: visibles, siguiente } = cortar(filas, POR_PAGINA);
    return { elementos: await this.completar(visibles, lector), siguiente };
  }

  async una(id: string, lector: Lector): Promise<Publicacion> {
    const [completa] = await this.completar(
      [await this.exigir(id, lector)],
      lector,
    );
    if (!completa) throw publicacionNoExiste();
    return completa;
  }

  /** La fila, si existe y quien mira puede saber de ella. Si no, 404. */
  async exigir(id: string, lector: Lector): Promise<Fila> {
    const [fila] = await this.db
      .select()
      .from(publicaciones)
      .where(and(eq(publicaciones.id, id), eq(publicaciones.oculta, false)));
    if (!fila || seOculta(fila.explicita, lector)) throw publicacionNoExiste();
    return fila;
  }

  /** Para comentar o reaccionar hay que poder verla entera. */
  async exigirVisible(id: string, lector: Lector): Promise<Fila> {
    const fila = await this.exigir(id, lector);
    if (bloqueoDe(fila.explicita, lector)) throw publicacionNoExiste();
    return fila;
  }

  /** Agrega artista, audio, cantidades y si quien mira ya reaccionó. */
  async completar(filas: Fila[], lector: Lector): Promise<Publicacion[]> {
    if (filas.length === 0) return [];
    const ids = filas.map((f) => f.id);
    const artistas = await this.catalogo.resumenes(
      filas.map((f) => f.artistaId),
    );
    const canciones = new Map(
      (
        await this.catalogo.cancionesConContexto(
          filas.flatMap((f) => f.cancionId ?? []),
          lector,
        )
      ).map((c) => [c.id, c]),
    );
    const contar = async (
      tabla: typeof comentarios | typeof reaccionesPublicaciones,
    ) =>
      new Map(
        (
          await this.db
            .select({ id: tabla.publicacionId, n: count() })
            .from(tabla)
            .where(
              and(
                inArray(tabla.publicacionId, ids),
                tabla === comentarios
                  ? eq(comentarios.oculto, false)
                  : undefined,
              ),
            )
            .groupBy(tabla.publicacionId)
        ).map((f) => [f.id, f.n]),
      );
    const nComentarios = await contar(comentarios);
    const nReacciones = await contar(reaccionesPublicaciones);
    const mias = new Set(
      lector.usuarioId
        ? (
            await this.db
              .select({ id: reaccionesPublicaciones.publicacionId })
              .from(reaccionesPublicaciones)
              .where(
                and(
                  eq(reaccionesPublicaciones.usuarioId, lector.usuarioId),
                  inArray(reaccionesPublicaciones.publicacionId, ids),
                ),
              )
          ).map((f) => f.id)
        : [],
    );

    const completas = await Promise.all(
      filas.map(async (f): Promise<Publicacion | null> => {
        const artista = artistas.get(f.artistaId);
        if (!artista) return null;
        const bloqueo = bloqueoDe(f.explicita, lector);
        let audio: Publicacion['audio'] = null;
        if (!bloqueo) {
          if (f.cancionId) audio = canciones.get(f.cancionId) ?? null;
          else if (f.audioUrl && f.audioDuracion)
            audio = await this.catalogo.audioDePublicacion(f.artistaId, {
              publicacionId: f.id,
              titulo: f.audioTitulo ?? 'Nota de voz',
              referencia: f.audioUrl,
              duracionSegundos: f.audioDuracion,
              explicito: f.explicita,
            });
        }
        return {
          id: f.id,
          artista,
          fecha: f.fecha.toISOString(),
          texto: bloqueo ? '' : f.texto,
          foto:
            bloqueo || !f.fotoUrl
              ? null
              : {
                  url: await direccionDe(this.almacen, f.fotoUrl),
                  descripcion: f.fotoDescripcion ?? '',
                },
          audio,
          exclusiva: f.exclusiva,
          explicita: f.explicita,
          bloqueo,
          comentarios: nComentarios.get(f.id) ?? 0,
          reacciones: nReacciones.get(f.id) ?? 0,
          miReaccion: mias.has(f.id),
        };
      }),
    );
    return completas.filter((p) => p !== null);
  }

  async reaccionar(id: string, lector: Lector, activa: boolean): Promise<void> {
    await this.exigirVisible(id, lector);
    const usuarioId = lector.usuarioId!;
    if (activa)
      await this.db
        .insert(reaccionesPublicaciones)
        .values({ usuarioId, publicacionId: id })
        .onConflictDoNothing();
    else
      await this.db
        .delete(reaccionesPublicaciones)
        .where(
          and(
            eq(reaccionesPublicaciones.usuarioId, usuarioId),
            eq(reaccionesPublicaciones.publicacionId, id),
          ),
        );
  }

  /** La publica un creador verificado desde su estudio. */
  async crear(
    usuarioId: string,
    p: NuevaPublicacion,
    lector: Lector,
  ): Promise<Publicacion> {
    const a = await this.perfiles.propio(usuarioId);
    exigirVerificado(a);
    if (p.cancionId) await this.musica.exigirPublicada(usuarioId, p.cancionId);
    await this.limites.exigir('publicar', usuarioId, LIMITE_PUBLICAR);
    const fila = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const listo = { listo: true };
      const [foto] = p.fotoId
        ? await this.medios.usar(tx, usuarioId, [p.fotoId], 'imagen', listo)
        : [];
      const [audio] = p.audioId
        ? await this.medios.usar(
            tx,
            usuarioId,
            [p.audioId],
            'audio-publicacion',
            listo,
          )
        : [];
      const [nueva] = await tx
        .insert(publicaciones)
        .values({
          artistaId: a.id,
          texto: p.texto,
          fotoId: foto?.id,
          fotoUrl: foto && this.medios.clave(foto, 'imagen.webp'),
          fotoDescripcion: foto && p.fotoDescripcion,
          audioId: audio?.id,
          audioUrl: audio && this.medios.clave(audio, 'alta.m4a'),
          audioTitulo: audio && (p.audioTitulo ?? 'Nota de voz'),
          audioDuracion:
            audio?.resultado?.clase === 'audio'
              ? audio.resultado.duracionSegundos
              : null,
          cancionId: p.cancionId,
          exclusiva: p.exclusiva,
          explicita: p.explicita,
        })
        .returning();
      await avisarSeguidores(tx, {
        artistaId: a.id,
        tipo: 'publicacion',
        publicacionId: nueva!.id,
      });
      return nueva!;
    });
    // Quien la escribió la ve entera, aunque no tenga activado lo explícito.
    const [completa] = await this.completar([fila], {
      ...lector,
      verExplicito: true,
    });
    return completa!;
  }

  async borrar(usuarioId: string, id: string): Promise<void> {
    const a = await this.perfiles.propio(usuarioId);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [fila] = await tx
        .delete(publicaciones)
        .where(and(eq(publicaciones.id, id), eq(publicaciones.artistaId, a.id)))
        .returning();
      if (!fila) throw publicacionNoExiste();
      await this.medios.soltar(tx, [fila.fotoId, fila.audioId]);
    });
  }

  /** Para moderación: si existe algo que reportar con ese id. */
  async existe(id: string, lector: Lector): Promise<boolean> {
    const [fila] = await this.db
      .select({ explicita: publicaciones.explicita })
      .from(publicaciones)
      .where(and(eq(publicaciones.id, id), eq(publicaciones.oculta, false)));
    return fila !== undefined && !seOculta(fila.explicita, lector);
  }

  async paraModerar(id: string): Promise<Moderable | null> {
    const [p] = await this.db
      .select()
      .from(publicaciones)
      .where(eq(publicaciones.id, id));
    if (!p) return null;
    const a = await this.perfiles.porId(p.artistaId);
    return {
      autorId: a?.usuarioId ?? null,
      titulo: `Publicación de ${a?.nombre ?? 'un creador'}`,
      texto: [p.texto, p.audioTitulo, p.fotoDescripcion]
        .filter(Boolean)
        .join('\n'),
      ruta: `/publicaciones/${p.id}`,
      explicito: p.explicita,
      oculto: p.oculta,
      archivos: archivosDe(['imagen', p.fotoUrl], ['audio', p.audioUrl]),
      medios: sinNulos([p.fotoId, p.audioId]),
    };
  }

  async moderar(
    db: BaseDatos,
    id: string,
    { oculto, explicito }: { oculto?: boolean; explicito?: boolean },
  ): Promise<void> {
    if (oculto === undefined && explicito === undefined) return;
    await db
      .update(publicaciones)
      .set({ oculta: oculto, explicita: explicito })
      .where(eq(publicaciones.id, id));
    // Los avisos que ya salieron llevaban un pedazo del texto.
    if (oculto)
      await db
        .delete(notificaciones)
        .where(eq(notificaciones.publicacionId, id));
  }
}
