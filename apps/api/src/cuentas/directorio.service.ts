import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { usuarios } from './tablas.js';

/** Lo único que los demás módulos pueden saber de una cuenta: su nombre de usuario. */
@Injectable()
export class DirectorioService {
  constructor(@Inject(BASE_DATOS) private readonly db: BaseDatos) {}

  /**
   * Nombres por id. Las cuentas pendientes o bloqueadas no aparecen: lo que hayan
   * escrito deja de verse (por ejemplo, si el acudiente revoca su permiso).
   */
  async nombres(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const filas = await this.db
      .select({ id: usuarios.id, nombre: usuarios.name })
      .from(usuarios)
      .where(
        and(
          inArray(usuarios.id, [...new Set(ids)]),
          eq(usuarios.estado, 'activa'),
        ),
      );
    return new Map(filas.map((f) => [f.id, f.nombre]));
  }
}
