// Configuración pública de la web. Las variables NEXT_PUBLIC_* llegan al navegador:
// ninguna puede ser secreta (docs/seguridad.md, sección 7).

/** Marcador mientras no exista el correo de contacto real. Impide compilar para producción. */
export const CORREO_PENDIENTE = 'correo-pendiente@escena.invalid';

/**
 * La API vista desde el navegador: la misma dirección de la web. Next.js reenvía
 * /api/* a la API (next.config.ts), así que todo va por un solo puerto.
 */
export const RUTA_API = '/api';

/** Correo para pedir la baja de la lista o el borrado de los datos. */
export const CORREO_CONTACTO =
  process.env.NEXT_PUBLIC_CORREO_CONTACTO ?? CORREO_PENDIENTE;
