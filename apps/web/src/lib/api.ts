import type { CodigoError } from '@escena/tipos';
import { CODIGOS_ERROR } from '@escena/tipos';
import type { ZodType } from 'zod';
import { RUTA_API } from '@/config/publico';

export type Resultado<T> =
  | { ok: true; datos: T }
  | { ok: false; estado: number; codigo?: CodigoError; mensaje: string };

const SIN_CONEXION =
  'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.';
const GENERICO = 'Algo salió mal de nuestro lado. Inténtalo de nuevo.';

/**
 * Llama a la API desde el navegador con la cookie de sesión. Nunca lanza: devuelve el
 * error ya en palabras claras. Lo que llega se valida con el esquema antes de usarse.
 */
export async function llamarApi<T = undefined>(
  metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  ruta: string,
  { cuerpo, esquema }: { cuerpo?: unknown; esquema?: ZodType<T> } = {},
): Promise<Resultado<T>> {
  try {
    const respuesta = await fetch(`${RUTA_API}${ruta}`, {
      method: metodo,
      credentials: 'same-origin',
      headers:
        cuerpo === undefined ? {} : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(15_000),
    });
    if (!respuesta.ok) return await leerError(respuesta);
    const datos = esquema
      ? esquema.parse(await respuesta.json())
      : (undefined as T);
    return { ok: true, datos };
  } catch {
    return { ok: false, estado: 0, mensaje: SIN_CONEXION };
  }
}

async function leerError(
  respuesta: Response,
): Promise<Extract<Resultado<never>, { ok: false }>> {
  const estado = respuesta.status;
  const cuerpo = (await respuesta.json().catch(() => null)) as {
    message?: unknown;
    codigo?: unknown;
  } | null;
  return {
    ok: false,
    estado,
    codigo: CODIGOS_ERROR.find((c) => c === cuerpo?.codigo),
    mensaje:
      estado < 500 && typeof cuerpo?.message === 'string'
        ? cuerpo.message
        : GENERICO,
  };
}
