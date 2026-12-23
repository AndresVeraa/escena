import { Inject, Injectable } from '@nestjs/common';
import { desc, eq, notInArray } from 'drizzle-orm';
import type { CorreoDesarrollo } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import type { Correo, EnviadorCorreos } from './correos.js';
import { correosDesarrollo } from './tablas.js';

const MAXIMO = 50;

/** No envía nada: guarda los últimos correos para verlos en /dev/correos. */
@Injectable()
export class BandejaDesarrollo implements EnviadorCorreos {
  constructor(@Inject(BASE_DATOS) private readonly db: BaseDatos) {}

  async enviar({ boton, ...correo }: Correo): Promise<void> {
    await this.db
      .insert(correosDesarrollo)
      .values({ ...correo, boton: boton ?? null });
    const recientes = this.db
      .select({ id: correosDesarrollo.id })
      .from(correosDesarrollo)
      .orderBy(desc(correosDesarrollo.fecha))
      .limit(MAXIMO);
    await this.db
      .delete(correosDesarrollo)
      .where(notInArray(correosDesarrollo.id, recientes));
  }

  async listar(para?: string): Promise<CorreoDesarrollo[]> {
    const filas = await this.db
      .select()
      .from(correosDesarrollo)
      .where(para ? eq(correosDesarrollo.para, para) : undefined)
      .orderBy(desc(correosDesarrollo.fecha));
    return filas.map((f) => ({ ...f, fecha: f.fecha.toISOString() }));
  }
}
