import type { ZodType } from 'zod';

/** Escribe las barras de DD/MM/AAAA mientras la persona teclea los números. */
export function formatearFecha(texto: string): string {
  const n = texto.replace(/\D/g, '').slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
}

/** "24/07/2000" → "2000-07-24" (como la espera la API). Incompleta → "". */
export function fechaIso(texto: string): string {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  return partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : '';
}

/**
 * Página de Escena a la que se vuelve después de entrar. Solo rutas propias: un enlace
 * con ?volver=https://otro-sitio no puede sacar a nadie de aquí.
 */
export function rutaInterna(valor: unknown, porDefecto: string): string {
  return typeof valor === 'string' && /^\/(?![/\\])[\w\-./]*$/.test(valor)
    ? valor
    : porDefecto;
}

export type Errores = Record<string, string>;

/** Valida con el mismo esquema de la API. Devuelve un mensaje por campo ("acudiente.correo"). */
export function validar<T>(
  esquema: ZodType<T>,
  datos: unknown,
): { datos: T; errores: null } | { datos: null; errores: Errores } {
  const r = esquema.safeParse(datos);
  if (r.success) return { datos: r.data, errores: null };
  const errores: Errores = {};
  for (const e of r.error.issues) {
    const vacio =
      e.code === 'too_small' && 'minimum' in e && Number(e.minimum) === 1;
    errores[e.path.join('.')] ??= vacio ? 'Completa este campo.' : e.message;
  }
  return { datos: null, errores };
}
