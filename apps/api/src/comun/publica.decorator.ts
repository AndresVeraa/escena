import { SetMetadata } from '@nestjs/common';

export const CLAVE_RUTA_PUBLICA = 'rutaPublica';

/**
 * Marca una ruta (o un controlador entero) como pública: se puede usar sin sesión.
 * Todo lo que no lleve esta marca queda cerrado (docs/seguridad.md, sección 1).
 */
export const Publica = () => SetMetadata(CLAVE_RUTA_PUBLICA, true);
