import { Module } from '@nestjs/common';
import { ListaEsperaController } from './lista-espera.controller.js';
import { ListaEsperaService } from './lista-espera.service.js';

@Module({
  controllers: [ListaEsperaController],
  providers: [ListaEsperaService],
})
export class ListaEsperaModule {}
