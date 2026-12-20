import { describe, expect, it } from 'vitest';
import { esNombreReservado, slugArtistaSchema } from './slug.js';

const valido = (s: string) => slugArtistaSchema.safeParse(s).success;

describe('slugArtistaSchema', () => {
  it.each([
    'camilorios',
    'camilo-rios',
    'banda-del-norte',
    'dj-77',
    'la-sonora-cucutena',
    'artista-de-ejemplo',
  ])('acepta "%s"', (s) => expect(valido(s)).toBe(true));

  it('convierte a minúsculas: "CamiloRios" equivale a "camilorios"', () => {
    expect(slugArtistaSchema.parse('CamiloRios')).toBe('camilorios');
  });

  it.each([
    'ab',
    'a'.repeat(31),
    '-camilo',
    'camilo-',
    'camilo--rios',
    'camilo rios',
    'camilo_rios',
    'camiló',
    '../admin',
    'camilo.rios',
  ])('rechaza el formato "%s"', (s) => expect(valido(s)).toBe(false));
});

describe('esNombreReservado', () => {
  it.each([
    'privacidad',
    'diseno',
    'explorar',
    'admin',
    'soporte',
    'escena',
    'api',
    'ajustes',
    'login',
  ])('reserva la ruta o palabra "%s"', (s) =>
    expect(esNombreReservado(s)).toBe(true),
  );

  it.each(['ADMIN', 'Escena', 'PrivaCidad', 'SOPORTE'])(
    'no distingue mayúsculas: "%s"',
    (s) => expect(esNombreReservado(s)).toBe(true),
  );

  it.each(['es-cena', 'mi-perfil', 'lista-espera', 'ad-min'])(
    'no se salta con guiones: "%s"',
    (s) => expect(esNombreReservado(s)).toBe(true),
  );

  it.each(['3scena', 'e5cena', '4dmin', 'adm1n', 's0porte'])(
    'no se salta con números que imitan letras: "%s"',
    (s) => expect(esNombreReservado(s)).toBe(true),
  );

  it.each([
    'soporte-escena',
    'escena-ayuda',
    'escenaoficial',
    'admin2',
    'equipo-escena',
    'perfil-verificado',
    'staff-cucuta',
  ])('bloquea nombres que suplantan a la plataforma: "%s"', (s) =>
    expect(esNombreReservado(s)).toBe(true),
  );

  it.each(['camilorios', 'banda-del-norte', 'la-sonora-cucutena', 'dj-77'])(
    'deja libre "%s"',
    (s) => expect(esNombreReservado(s)).toBe(false),
  );
});
