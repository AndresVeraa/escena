import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  respuestaAcudienteSchema,
  soloTokenSchema,
  type RespuestaAcudiente,
  type SolicitudAcudiente,
  type SoloToken,
} from '@escena/tipos';
import { Publica } from '../comun/publica.decorator.js';
import { AcudientesService } from './acudientes.service.js';

/**
 * Rutas públicas declaradas: el acudiente no tiene cuenta. Su llave es el código del
 * enlace, que va en el cuerpo (nunca en la dirección, donde quedaría en los registros).
 */
@Publica()
@Controller('acudiente')
export class AcudientesController {
  constructor(private readonly acudientes: AcudientesService) {}

  @Post('consultar')
  @HttpCode(HttpStatus.OK)
  consultar(
    @Body({ schema: soloTokenSchema }) { token }: SoloToken,
    @Req() peticion: Request,
  ): Promise<SolicitudAcudiente> {
    return this.acudientes.consultar(token, peticion);
  }

  @Post('responder')
  @HttpCode(HttpStatus.NO_CONTENT)
  responder(
    @Body({ schema: respuestaAcudienteSchema }) respuesta: RespuestaAcudiente,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.acudientes.responder(respuesta, peticion);
  }

  @Post('revocar')
  @HttpCode(HttpStatus.NO_CONTENT)
  revocar(
    @Body({ schema: soloTokenSchema }) { token }: SoloToken,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.acudientes.revocar(token, peticion);
  }
}
