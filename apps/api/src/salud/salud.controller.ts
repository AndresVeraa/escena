import { Controller, Get } from '@nestjs/common';
import type { RespuestaSalud } from '@escena/tipos';
import { Publica } from '../comun/publica.decorator.js';

@Controller('salud')
export class SaludController {
  @Publica()
  @Get()
  consultar(): RespuestaSalud {
    return { estado: 'ok' };
  }
}
