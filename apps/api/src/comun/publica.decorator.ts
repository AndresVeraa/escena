import { applyDecorators, SetMetadata } from '@nestjs/common';

export const CLAVE_RUTA_PUBLICA = 'rutaPublica';

/**
 * Marca una ruta (o un controlador entero) como pública: se puede usar sin sesión.
 * Todo lo que no lleve esta marca queda cerrado (docs/seguridad.md, sección 1).
 */
export const Publica = () => SetMetadata(CLAVE_RUTA_PUBLICA, true);

export const CLAVE_CON_LECTOR = 'rutaPublicaConLector';
/**
 * Ruta pública que además mira si hay sesión, porque lo que muestra depende de quién
 * mira (contenido explícito, si ya reaccionó). Sin sesión también responde.
 */
export const PublicaConLector = () =>
  applyDecorators(Publica(), SetMetadata(CLAVE_CON_LECTOR, true));
