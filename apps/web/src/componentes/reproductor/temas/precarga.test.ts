import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEMAS_REPRODUCTOR } from '@escena/tipos';
import { capasDelTema } from './precarga';

describe('capasDelTema', () => {
  it.each(TEMAS_REPRODUCTOR)(
    'el tema %s precarga imágenes que existen en public',
    (tema) => {
      const capas = capasDelTema(tema);
      expect(capas.length).toBeGreaterThan(0);
      for (const url of capas) {
        expect(url).toMatch(/\.(webp|png)$/);
        expect(existsSync(join(process.cwd(), 'public', url))).toBe(true);
      }
    },
  );
});
