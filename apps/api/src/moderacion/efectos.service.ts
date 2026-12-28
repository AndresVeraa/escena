import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { TipoReportable } from '@escena/tipos';
import type { BaseDatos } from '../base-datos/base-datos.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import { EquipoService } from '../cuentas/equipo.service.js';
import { ContenidoService } from './contenido.service.js';
import { casos, medidas } from './tablas.js';

/**
 * Deja las cuentas y el contenido como dicen las medidas vigentes. Se calcula desde cero
 * cada vez: levantar una medida nunca deshace otra que sigue en pie.
 */
@Injectable()
export class EfectosService {
  constructor(
    private readonly contenido: ContenidoService,
    private readonly equipo: EquipoService,
    private readonly perfiles: PerfilService,
  ) {}

  async deCuenta(db: BaseDatos, usuarioId: string): Promise<void> {
    const vigentes = await db
      .select({ hasta: medidas.hasta })
      .from(medidas)
      .where(
        and(
          eq(medidas.usuarioId, usuarioId),
          eq(medidas.tipo, 'suspender'),
          eq(medidas.estado, 'vigente'),
        ),
      );
    const hasta =
      vigentes.length === 0
        ? undefined
        : vigentes.some((m) => m.hasta === null)
          ? null
          : new Date(Math.max(...vigentes.map((m) => m.hasta!.getTime())));
    await this.equipo.suspender(db, usuarioId, hasta);
    await this.perfiles.suspender(db, usuarioId, hasta !== undefined);
  }

  async deContenido(
    db: BaseDatos,
    tipo: TipoReportable,
    id: string,
  ): Promise<void> {
    const vigentes = await db
      .select({ tipo: medidas.tipo, oculto: medidas.oculto })
      .from(medidas)
      .where(
        and(
          eq(medidas.objetoTipo, tipo),
          eq(medidas.objetoId, id),
          eq(medidas.estado, 'vigente'),
        ),
      );
    const [preventivo] = await db
      .select({ id: casos.id })
      .from(casos)
      .where(
        and(
          eq(casos.tipo, tipo),
          eq(casos.objetoId, id),
          eq(casos.estado, 'abierto'),
          eq(casos.ocultoPreventivo, true),
        ),
      );
    await this.contenido.cambiar(db, tipo, id, {
      oculto: preventivo !== undefined || vigentes.some((m) => m.oculto),
    });
  }
}
