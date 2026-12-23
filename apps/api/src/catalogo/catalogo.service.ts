import { Inject, Injectable } from '@nestjs/common';
import { asc, desc, eq } from 'drizzle-orm';
import type { ArtistaPublico } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import {
  artistas,
  canciones,
  fechasConciertos,
  lanzamientos,
} from './tablas.js';

/** El módulo catálogo es dueño de artistas, lanzamientos, canciones y fechas. */
@Injectable()
export class CatalogoService {
  constructor(@Inject(BASE_DATOS) private readonly db: BaseDatos) {}

  /** Para otros módulos: si la dirección ya es de un artista. */
  async existeArtista(slug: string): Promise<boolean> {
    const [fila] = await this.db
      .select({ id: artistas.id })
      .from(artistas)
      .where(eq(artistas.slug, slug));
    return fila !== undefined;
  }

  /** El perfil público, o null si no existe. El slug llega ya en minúsculas. */
  async buscarArtistaPorSlug(slug: string): Promise<ArtistaPublico | null> {
    const [a] = await this.db
      .select()
      .from(artistas)
      .where(eq(artistas.slug, slug));
    if (!a) return null;
    const discos = await this.db
      .select()
      .from(lanzamientos)
      .where(eq(lanzamientos.artistaId, a.id))
      .orderBy(desc(lanzamientos.fecha))
      .limit(50);
    const pistas = await this.db
      .select()
      .from(canciones)
      .where(eq(canciones.artistaId, a.id))
      .orderBy(asc(canciones.orden));
    const fechas = await this.db
      .select()
      .from(fechasConciertos)
      .where(eq(fechasConciertos.artistaId, a.id))
      .orderBy(asc(fechasConciertos.fecha))
      .limit(50);
    // Se nombra cada campo: así una columna nueva nunca se publica sin querer.
    return {
      slug: a.slug,
      nombre: a.nombre,
      ciudad: a.ciudad,
      generos: a.generos,
      biografiaCorta: a.biografiaCorta,
      biografia: a.biografia,
      fundador: a.fundador,
      esEjemplo: a.esEjemplo,
      fotoUrl: a.fotoUrl,
      colores: a.colores,
      enlaces: a.enlaces,
      botonDinamico: a.botonDinamico,
      tema: a.tema,
      lanzamientos: discos.map((l) => ({
        id: l.slug,
        titulo: l.titulo,
        tipo: l.tipo,
        fecha: l.fecha,
        portadaUrl: l.portadaUrl,
        canciones: pistas
          .filter((c) => c.lanzamientoId === l.id)
          .map((c) => ({
            id: c.slug,
            titulo: c.titulo,
            duracionSegundos: c.duracionSegundos,
            audioUrl: c.audioUrl,
            envolventeUrl: c.envolventeUrl,
            historia: c.historia,
            explicito: c.explicito,
          })),
      })),
      fechas: fechas.map((f) => ({
        id: f.slug,
        fecha: f.fecha,
        lugar: f.lugar,
        ciudad: f.ciudad,
        boletasUrl: f.boletasUrl,
      })),
    };
  }
}
