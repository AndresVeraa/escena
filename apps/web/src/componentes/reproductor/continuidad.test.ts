import { describe, expect, it } from 'vitest';
import { esContinuacion } from './continuidad';
import type { CancionEnCola } from './ReproductorProvider';

const pistas = [
  { id: 'a', duracionSegundos: 44 },
  { id: 'b', duracionSegundos: 45 },
  { id: 'c', duracionSegundos: 38 },
];

const cancion = (
  id: string,
  lanzamiento = 'entre-rios',
  artista = 'artista-de-ejemplo',
): CancionEnCola => ({
  id,
  slug: id,
  sinPerdidaUrl: null,
  hlsUrl: null,
  bloqueo: null,
  publicacionId: null,
  titulo: id,
  duracionSegundos: 40,
  audioUrl: `/demo/${id}.wav`,
  envolventeUrl: null,
  historia: null,
  explicito: false,
  portadaUrl: '/demo/portada.svg',
  lanzamiento: {
    id: lanzamiento,
    titulo: 'Entre ríos',
    tipo: 'ep',
    portadaUrl: '/demo/portada.svg',
    pistas,
  },
  artista: {
    id: artista,
    fundador: false,
    roles: [],
    nombre: 'Artista',
    slug: artista,
    colores: { primario: '#000000', secundario: '#FFFFFF' },
    esEjemplo: true,
    ciudad: 'Cúcuta',
    generos: ['Fusión'],
    tema: 'tocadiscos',
    fotoUrl: '/demo/foto.svg',
    biografiaCorta: '',
    proximaFecha: null,
  },
});

describe('esContinuacion', () => {
  it('sí: la pista siguiente del mismo lanzamiento', () => {
    expect(esContinuacion(cancion('a'), cancion('b'))).toBe(true);
    expect(esContinuacion(cancion('b'), cancion('c'))).toBe(true);
  });

  it('no: saltarse una pista, volver atrás o repetir la misma', () => {
    expect(esContinuacion(cancion('a'), cancion('c'))).toBe(false);
    expect(esContinuacion(cancion('b'), cancion('a'))).toBe(false);
    expect(esContinuacion(cancion('b'), cancion('b'))).toBe(false);
  });

  it('no: otro lanzamiento u otro artista', () => {
    expect(esContinuacion(cancion('a'), cancion('b', 'otro-ep'))).toBe(false);
    expect(
      esContinuacion(cancion('a'), cancion('b', 'entre-rios', 'otra')),
    ).toBe(false);
  });

  it('no: al final de la cola', () => {
    expect(esContinuacion(cancion('c'), undefined)).toBe(false);
  });
});
