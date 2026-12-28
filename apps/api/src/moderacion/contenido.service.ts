import { Injectable } from '@nestjs/common';
import type { NuevoReporte, TipoReportable } from '@escena/tipos';
import { AgendaService } from '../agenda/agenda.service.js';
import { BeatsService } from '../beats/beats.service.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { MusicaService } from '../catalogo/musica.service.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import { SetsService } from '../catalogo/sets.service.js';
import { ColeccionService } from '../coleccion/coleccion.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import type { ConModeracion, Moderable } from '../comun/moderable.js';
import { MensajesService } from '../mensajes/mensajes.service.js';
import { ComentariosService } from '../social/comentarios.service.js';
import { PublicacionesService } from '../social/publicaciones.service.js';

type Copia = { de?: string; texto: string; fecha?: string }[];
/** Lo reportado. En lo privado solo hay lo que copió quien reporta. */
export type Reportado = Moderable & { copia: Copia | null };

const PRIVADO = {
  texto: '',
  ruta: null,
  explicito: false,
  oculto: false,
  archivos: [],
  medios: [],
};

/** De qué módulo es cada cosa que se puede reportar. Moderación no toca tablas ajenas. */
@Injectable()
export class ContenidoService {
  private readonly duenos: Partial<Record<TipoReportable, ConModeracion>>;

  constructor(
    private readonly catalogo: CatalogoService,
    private readonly sets: SetsService,
    private readonly coleccion: ColeccionService,
    private readonly publicaciones: PublicacionesService,
    private readonly comentarios: ComentariosService,
    private readonly beats: BeatsService,
    private readonly mensajes: MensajesService,
    private readonly agenda: AgendaService,
    musica: MusicaService,
    perfiles: PerfilService,
  ) {
    this.duenos = {
      artista: perfiles,
      cancion: musica,
      set: sets,
      playlist: coleccion,
      publicacion: publicaciones,
      comentario: comentarios,
      beat: beats,
    };
  }

  /** Cómo está ahora. null si es privado o ya no existe. */
  async ver(tipo: TipoReportable, id: string): Promise<Moderable | null> {
    const m = await this.duenos[tipo]?.paraModerar(id);
    // Los archivos de los artistas de ejemplo son públicos: no hay nada que proteger.
    return m
      ? { ...m, archivos: m.archivos.filter((a) => !a.clave.startsWith('/')) }
      : null;
  }

  cambiar(
    ...[db, tipo, id, cambios]: [
      Parameters<ConModeracion['moderar']>[0],
      TipoReportable,
      string,
      { oculto?: boolean; explicito?: boolean },
    ]
  ): Promise<void> {
    return this.duenos[tipo]?.moderar(db, id, cambios) ?? Promise.resolve();
  }

  /** Lo que alguien quiere reportar, solo si esa persona lo puede ver. */
  async reportado(
    { tipo, id }: NuevoReporte,
    lector: Lector,
  ): Promise<Reportado | null> {
    const yo = lector.usuarioId!;
    if (tipo === 'conversacion') {
      const r = await this.mensajes.copiaParaReporte(id, yo);
      return (
        r && {
          ...PRIVADO,
          autorId: r.de,
          titulo: 'Conversación privada',
          copia: r.copia,
        }
      );
    }
    if (tipo === 'solicitud-fecha') {
      const r = await this.agenda.recibio(id, yo);
      return (
        r && {
          ...PRIVADO,
          autorId: r.de,
          titulo: 'Solicitud de fecha',
          copia: [{ texto: r.texto }],
        }
      );
    }
    if (!(await this.loVe(tipo, id, lector))) return null;
    const m = await this.ver(tipo, id);
    return m && { ...m, copia: null };
  }

  private async loVe(
    tipo: TipoReportable,
    id: string,
    lector: Lector,
  ): Promise<boolean> {
    switch (tipo) {
      case 'artista':
        return (await this.catalogo.resumenes([id])).has(id);
      case 'cancion':
        return (
          (await this.catalogo.cancionesConContexto([id], lector)).length > 0
        );
      case 'set':
        return this.sets.existePublico(id);
      case 'playlist':
        return this.coleccion.existePublica(id);
      case 'publicacion':
        return this.publicaciones.existe(id, lector);
      case 'comentario':
        return this.comentarios.existe(id, lector);
      case 'beat':
        // El catálogo de beats solo lo ven los creadores.
        return (
          (await this.catalogo.artistaDeUsuario(lector.usuarioId!)) !== null &&
          (await this.beats.existePublico(id))
        );
      default:
        return false;
    }
  }
}
