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
  solicitudListaEsperaSchema,
  type RespuestaListaEspera,
  type SolicitudListaEspera,
} from '@escena/tipos';
import { Publica } from '../comun/publica.decorator.js';
import { ListaEsperaService } from './lista-espera.service.js';

@Controller('lista-espera')
export class ListaEsperaController {
  constructor(private readonly servicio: ListaEsperaService) {}

  /** Ruta pública declarada (docs/seguridad.md): la usa la página "Muy pronto". */
  @Publica()
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async inscribir(
    @Body({ schema: solicitudListaEsperaSchema })
    solicitud: SolicitudListaEspera,
    @Req() peticion: Request,
  ): Promise<RespuestaListaEspera> {
    // Con TRUST_PROXY bien configurado, req.ip es la IP real de la persona.
    await this.servicio.inscribir(solicitud, peticion.ip ?? 'desconocida');
    // Misma respuesta si el correo es nuevo, si ya estaba o si era un bot.
    return { ok: true };
  }
}
