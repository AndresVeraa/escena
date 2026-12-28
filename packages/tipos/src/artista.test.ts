import { describe, expect, it } from 'vitest';
import {
  artistaPublicoSchema,
  cantidadValida,
  lanzamientoPublicoSchema,
  type ArtistaPublico,
  type CancionPublica,
  type LanzamientoPublico,
} from './artista.js';

const cancion = (id: string): CancionPublica => ({
  id,
  slug: id,
  titulo: `Canción ${id}`,
  duracionSegundos: 180,
  audioUrl: `/demo/${id}.wav`,
  sinPerdidaUrl: null,
  hlsUrl: null,
  bloqueo: null,
  envolventeUrl: null,
  historia: null,
  explicito: false,
});

const lanzamiento = (
  cambios: Partial<LanzamientoPublico> = {},
): LanzamientoPublico => ({
  id: 'ep-1',
  titulo: 'Un EP',
  tipo: 'ep',
  fecha: '2026-12-01',
  portadaUrl: '/demo/portada.svg',
  canciones: [cancion('a'), cancion('b')],
  ...cambios,
});

const artista = (lanzamientos: LanzamientoPublico[]): ArtistaPublico => ({
  id: 'artista-1',
  slug: 'artista-de-prueba',
  nombre: 'Artista de prueba',
  ciudad: 'Cúcuta',
  generos: ['Fusión'],
  biografiaCorta: '',
  biografia: '',
  fundador: false,
  roles: ['artista'],
  recibeFechas: false,
  sinVerificar: false,
  esEjemplo: true,
  fotoUrl: '/demo/foto.svg',
  colores: { primario: '#0F3A42', secundario: '#9E4718' },
  enlaces: [],
  botonDinamico: { tipo: 'compartir' },
  tema: 'tocadiscos',
  lanzamientos,
  fechas: [],
});

describe('lanzamientoPublicoSchema', () => {
  it('acepta un EP con sus canciones en orden', () => {
    const r = lanzamientoPublicoSchema.parse(lanzamiento());
    expect(r.canciones.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('acepta un EP al que le faltan canciones (a un menor no le llegan las explícitas)', () => {
    expect(
      lanzamientoPublicoSchema.safeParse(
        lanzamiento({ canciones: [cancion('a')] }),
      ).success,
    ).toBe(true);
  });

  it.each([
    ['sencillo', 1, true],
    ['sencillo', 3, true],
    ['sencillo', 4, false],
    ['ep', 1, false],
    ['ep', 2, true],
    ['ep', 7, true],
    ['ep', 8, false],
    ['album', 1, false],
    ['album', 40, true],
    ['album', 41, false],
  ] as const)('un %s con %i canciones: %s', (tipo, n, valido) => {
    expect(cantidadValida(tipo, n)).toBe(valido);
  });

  it('rechaza un tipo que no existe y una fecha mal escrita', () => {
    expect(
      lanzamientoPublicoSchema.safeParse({ ...lanzamiento(), tipo: 'mixtape' })
        .success,
    ).toBe(false);
    expect(
      lanzamientoPublicoSchema.safeParse(lanzamiento({ fecha: '01/12/2026' }))
        .success,
    ).toBe(false);
  });

  it('rechaza portadas con enlaces que no son https ni rutas del sitio', () => {
    for (const portadaUrl of [
      'javascript:alert(1)',
      'http://ejemplo.com/a.jpg',
      '//otro.com/a.jpg',
    ]) {
      expect(
        lanzamientoPublicoSchema.safeParse(lanzamiento({ portadaUrl })).success,
      ).toBe(false);
    }
  });
});

describe('artistaPublicoSchema', () => {
  it('acepta varios lanzamientos', () => {
    const r = artistaPublicoSchema.safeParse(
      artista([
        lanzamiento(),
        lanzamiento({
          id: 'sencillo-1',
          tipo: 'sencillo',
          canciones: [cancion('c')],
        }),
      ]),
    );
    expect(r.success).toBe(true);
  });

  it('rechaza dos lanzamientos con el mismo id', () => {
    const r = artistaPublicoSchema.safeParse(
      artista([
        lanzamiento(),
        lanzamiento({ canciones: [cancion('c'), cancion('d')] }),
      ]),
    );
    expect(r.success).toBe(false);
  });

  it('rechaza la misma canción en dos lanzamientos', () => {
    const r = artistaPublicoSchema.safeParse(
      artista([
        lanzamiento(),
        lanzamiento({
          id: 'otro',
          tipo: 'sencillo',
          canciones: [cancion('a')],
        }),
      ]),
    );
    expect(r.success).toBe(false);
  });

  it('acepta un artista sin lanzamientos todavía', () => {
    expect(artistaPublicoSchema.safeParse(artista([])).success).toBe(true);
  });
});

describe('tema del reproductor', () => {
  it('solo acepta los temas que existen', () => {
    const base = artistaPublicoSchema.parse(artista([]));
    expect(
      artistaPublicoSchema.safeParse({ ...base, tema: 'casete' }).success,
    ).toBe(true);
    expect(
      artistaPublicoSchema.safeParse({ ...base, tema: 'rocola' }).success,
    ).toBe(false);
  });
});
