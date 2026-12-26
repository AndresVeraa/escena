import { Controller, Get, Inject } from '@nestjs/common';
import type { RespuestaSalud } from '@escena/tipos';
import { sql } from 'drizzle-orm';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Publica } from '../comun/publica.decorator.js';

@Controller('salud')
export class SaludController {
  constructor(@Inject(BASE_DATOS) private readonly db: BaseDatos) {}

  /** Si la base no responde, falla: así Railway no publica una versión que no sirve. */
  @Publica()
  @Get()
  async consultar(): Promise<RespuestaSalud> {
    await this.db.execute(sql`select 1`);
    return { estado: 'ok' };
  }
}
