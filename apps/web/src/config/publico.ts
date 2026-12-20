// Configuración pública de la web. Las variables NEXT_PUBLIC_* llegan al navegador:
// ninguna puede ser secreta (docs/seguridad.md, sección 7).

/** Marcador mientras no exista el correo de contacto real. Impide compilar para producción. */
export const CORREO_PENDIENTE = 'correo-pendiente@escena.invalid';

/** Dirección de la API (sin barra final). */
export const URL_API = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
).replace(/\/$/, '');

/** Correo para pedir la baja de la lista o el borrado de los datos. */
export const CORREO_CONTACTO =
  process.env.NEXT_PUBLIC_CORREO_CONTACTO ?? CORREO_PENDIENTE;
