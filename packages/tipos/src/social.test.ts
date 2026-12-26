import { describe, expect, it } from 'vitest';
import {
  crearPlaylistSchema,
  cursorSchema,
  editarPlaylistSchema,
  notificacionSchema,
  nuevoComentarioSchema,
  nuevoReporteSchema,
  ordenPlaylistSchema,
} from './social.js';

const ID = '3f2b8f4e-6c1d-4a5b-9e7f-0a1b2c3d4e5f';

describe('nuevoComentarioSchema', () => {
  it('limpia espacios y caracteres invisibles, y conserva los saltos de línea', () => {
    expect(
      nuevoComentarioSchema.parse({ texto: '  hola\u202E\n\n\n\nmundo ' })
        .texto,
    ).toBe('hola \n\nmundo');
  });
  it('rechaza vacíos, solo invisibles, muy largos y campos desconocidos', () => {
    for (const cuerpo of [
      { texto: '   ' },
      { texto: '\u200B\u200B' },
      { texto: 'a'.repeat(501) },
      { texto: 'hola', autor: 'otra-persona' },
    ])
      expect(nuevoComentarioSchema.safeParse(cuerpo).success).toBe(false);
  });
});

describe('playlists', () => {
  it('nacen privadas', () => {
    expect(crearPlaylistSchema.parse({ nombre: 'Tardes' })).toEqual({
      nombre: 'Tardes',
      descripcion: '',
      publica: false,
    });
  });
  it('editar sin cambios, con dueño o con canciones repetidas se rechaza', () => {
    expect(editarPlaylistSchema.safeParse({}).success).toBe(false);
    expect(editarPlaylistSchema.safeParse({ usuarioId: ID }).success).toBe(
      false,
    );
    expect(ordenPlaylistSchema.safeParse({ canciones: [ID, ID] }).success).toBe(
      false,
    );
  });
});

describe('otros esquemas', () => {
  it('el cursor solo acepta fecha e id', () => {
    const bueno = `2026-12-25T10:00:00.000Z_${ID}`;
    expect(cursorSchema.safeParse({ antes: bueno }).success).toBe(true);
    for (const antes of ['ayer', `${bueno}'; drop table`, ''])
      expect(cursorSchema.safeParse({ antes }).success).toBe(false);
  });
  it('un reporte exige un motivo de la lista', () => {
    const base = { tipo: 'comentario', id: ID };
    expect(nuevoReporteSchema.safeParse(base).success).toBe(false);
    expect(
      nuevoReporteSchema.safeParse({ ...base, motivo: 'porque sí' }).success,
    ).toBe(false);
    expect(nuevoReporteSchema.parse({ ...base, motivo: 'acoso' }).detalle).toBe(
      '',
    );
  });
  it('una notificación solo lleva a páginas de Escena', () => {
    const ruta = notificacionSchema.shape.ruta;
    expect(ruta.safeParse('/publicaciones/abc').success).toBe(true);
    for (const mala of ['https://otro.com', 'javascript:alert(1)'])
      expect(ruta.safeParse(mala).success).toBe(false);
  });
});
