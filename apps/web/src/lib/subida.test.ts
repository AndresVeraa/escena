import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrirSubida,
  enviarArchivo,
  ErrorSubida,
  problemaDelArchivo,
  rangoParte,
} from './subida';

const MB = 1024 * 1024;
const ID = '3f0f5f0a-0000-4000-8000-000000000001';

/** Almacén de mentira: guarda qué partes llegaron y puede fallar a propósito. */
function montar(respuestas: number[]) {
  const enviadas: string[] = [];
  class Xhr {
    upload: { onprogress?: (e: { loaded: number }) => void } = {};
    onloadend?: () => void;
    status = 0;
    url = '';
    open(_: string, url: string) {
      this.url = url;
    }
    setRequestHeader() {}
    abort() {}
    send(parte: Blob) {
      this.status = respuestas.shift() ?? 200;
      enviadas.push(`${this.url}:${parte.size}:${this.status}`);
      this.upload.onprogress?.({ loaded: parte.size });
      queueMicrotask(() => this.onloadend?.());
    }
  }
  vi.stubGlobal('XMLHttpRequest', Xhr);
  return enviadas;
}
const memoria = new Map<string, string>();
const subida = (faltan: number[]) => ({
  id: ID,
  estado: 'subiendo' as const,
  tamano: 12 * MB,
  tamanoParte: 5 * MB,
  totalPartes: 3,
  faltan: faltan.map((numero) => ({ numero, url: `/p${numero}` })),
});
const json = (cuerpo: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(cuerpo), { status });

beforeEach(() => {
  memoria.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memoria.get(k) ?? null,
    setItem: (k: string, v: string) => memoria.set(k, v),
  });
  vi.stubGlobal('window', {
    // Al esperar para reintentar, la conexión "vuelve" de inmediato.
    addEventListener: (_: string, volvio: () => void) => queueMicrotask(volvio),
    removeEventListener() {},
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const archivo = () =>
  new File([new Uint8Array(12 * MB)], '01 - rio.wav', { lastModified: 1 });

describe('subida por partes', () => {
  it('reparte el archivo sin perder ni repetir bytes', () => {
    expect(rangoParte(1, 5, 12)).toEqual([0, 5]);
    expect(rangoParte(3, 5, 12)).toEqual([10, 12]);
  });

  it('avisa del formato y del tamaño antes de subir', () => {
    expect(
      problemaDelArchivo({ name: 'a.wav', size: 10 }, 'cancion'),
    ).toBeNull();
    expect(problemaDelArchivo({ name: 'a.exe', size: 10 }, 'cancion')).toMatch(
      /WAV/,
    );
    expect(problemaDelArchivo({ name: 'a.wav', size: 10 }, 'imagen')).toMatch(
      /JPG/,
    );
    expect(
      problemaDelArchivo({ name: 'a.wav', size: 201 * MB }, 'cancion'),
    ).toMatch(/200 MB/);
  });

  it('si una parte falla, pide permiso nuevo y repite solo esa', async () => {
    const enviadas = montar([200, 500]);
    const llamadas: string[] = [];
    vi.stubGlobal('fetch', (url: string) => {
      llamadas.push(url);
      return Promise.resolve(
        url.endsWith('/subida') ? json(subida([2, 3])) : json(null, 204),
      );
    });
    const avances: number[] = [];
    await enviarArchivo(
      archivo(),
      'cancion',
      subida([1, 2, 3]),
      new AbortController().signal,
      (n) => avances.push(n),
    );
    expect(enviadas).toEqual([
      `/p1:${5 * MB}:200`,
      `/p2:${5 * MB}:500`,
      `/p2:${5 * MB}:200`,
      `/p3:${2 * MB}:200`,
    ]);
    expect(avances.at(-1)).toBe(12 * MB);
    expect(llamadas.at(-1)).toContain('/completar');
  });

  it('se rinde con un mensaje claro si no vuelve la conexión', async () => {
    montar(Array.from({ length: 10 }, () => 0));
    vi.stubGlobal('fetch', () => Promise.reject(new Error('sin red')));
    await expect(
      enviarArchivo(
        archivo(),
        'cancion',
        subida([1]),
        new AbortController().signal,
        () => undefined,
      ),
    ).rejects.toThrow(ErrorSubida);
  });

  it('al elegir otra vez el mismo archivo, sigue donde quedó', async () => {
    const llamadas: string[] = [];
    vi.stubGlobal('fetch', (url: string, o: { method: string }) => {
      llamadas.push(`${o.method} ${url}`);
      return Promise.resolve(
        json(subida(o.method === 'GET' ? [3] : [1, 2, 3])),
      );
    });
    await abrirSubida(archivo(), 'cancion');
    const otra = await abrirSubida(archivo(), 'cancion');
    expect(otra.faltan).toHaveLength(1);
    expect(llamadas).toEqual([
      'POST /api/estudio/medios',
      `GET /api/estudio/medios/${ID}/subida`,
    ]);
  });
});
