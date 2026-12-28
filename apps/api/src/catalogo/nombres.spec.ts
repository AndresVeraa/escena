import { ordenDelNombre, slugDe, tituloDelNombre } from './nombres.js';

it.each([
  ['02 - Calle_diez.wav', 'Calle diez', 2],
  ['1. Intro.flac', 'Intro', 1],
  ['24 horas.mp3', '24 horas', 24],
  ['Río.m4a', 'Río', null],
  ['.wav', 'Sin título', null],
])('del archivo %s sale "%s"', (archivo, titulo, orden) => {
  expect(tituloDelNombre(archivo)).toBe(titulo);
  expect(ordenDelNombre(archivo)).toBe(orden);
});

it.each([
  ['Entre ríos (en vivo)', 'entre-rios-en-vivo'],
  ['¿¡!?', 'cancion'],
  ['Borrador 1', 'cancion-borrador-1'],
])('la dirección de "%s" es "%s"', (titulo, slug) =>
  expect(slugDe(titulo)).toBe(slug),
);
