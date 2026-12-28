import { describe, expect, it } from 'vitest';
import type { TipoLanzamiento } from '@escena/tipos';
import type { CancionEnCola } from '../ReproductorProvider';
import { cancionEn, claveSoporte, ubicar } from './contrato';

// Un álbum de cuatro canciones: en el casete, A = [a, b] y B = [c, d].
const pistas = [
  { id: 'a', duracionSegundos: 100 },
  { id: 'b', duracionSegundos: 100 },
  { id: 'c', duracionSegundos: 100 },
  { id: 'd', duracionSegundos: 100 },
];

const cancion = (
  id: string,
  lanzamiento = 'album',
  artista = 'artista-de-ejemplo',
): CancionEnCola => ({
  id,
  slug: id,
  sinPerdidaUrl: null,
  hlsUrl: null,
  bloqueo: null,
  publicacionId: null,
  titulo: id,
  duracionSegundos: 100,
  audioUrl: `/demo/${id}.wav`,
  envolventeUrl: null,
  historia: null,
  explicito: false,
  portadaUrl: '/demo/portada.svg',
  lanzamiento: {
    id: lanzamiento,
    titulo: 'Álbum',
    tipo: 'album',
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

const unLado = () => 1 as const;
const ladosDelCasete = (tipo: TipoLanzamiento) =>
  tipo === 'album' ? (2 as const) : (1 as const);

describe('ubicar', () => {
  it('el soporte es el lanzamiento de ese artista', () => {
    expect(claveSoporte(cancion('a'))).toBe('artista-de-ejemplo/album');
    expect(ubicar(cancion('a'), unLado).clave).toBe('artista-de-ejemplo/album');
  });

  it('con un lado, la canción conserva su posición en el lanzamiento', () => {
    const u = ubicar(cancion('c'), unLado);
    expect(u.lados).toHaveLength(1);
    expect(u).toMatchObject({ lado: 0, indiceEnLado: 2, indice: 2 });
  });

  it('con dos lados, la tercera canción abre el lado B', () => {
    const u = ubicar(cancion('c'), ladosDelCasete);
    expect(u.lados).toHaveLength(2);
    expect(u).toMatchObject({ lado: 1, indiceEnLado: 0, indice: 2 });
  });
});

describe('cancionEn', () => {
  const cola = ['a', 'b', 'c', 'd'].map((id) => cancion(id));

  it('encuentra la canción de la cola que suena en ese punto del lado', () => {
    const u = ubicar(cola[0]!, ladosDelCasete);
    // Lado B, a tres cuartos: la canción "d", en su segundo 50.
    expect(cancionEn(cola, cola[0]!, u, 1, 0.75)).toEqual({
      indiceEnCola: 3,
      segundos: 50,
    });
  });

  it('no elige una canción que no está en la cola', () => {
    const soloLaPrimera = [cola[0]!];
    const u = ubicar(cola[0]!, unLado);
    expect(cancionEn(soloLaPrimera, cola[0]!, u, 0, 0.9)).toBeNull();
  });

  it('no confunde un lanzamiento de otro artista con el mismo id', () => {
    const ajena = [cancion('a'), cancion('b', 'album', 'otro-artista')];
    const u = ubicar(ajena[0]!, unLado);
    expect(cancionEn(ajena, ajena[0]!, u, 0, 0.3)).toBeNull();
  });
});
