import { Module } from '@nestjs/common';
import { CatalogoController } from './catalogo.controller.js';
import { CatalogoService } from './catalogo.service.js';
import { EstudioController } from './estudio.controller.js';
import { FechasService } from './fechas.service.js';
import { MusicaService } from './musica.service.js';
import { PerfilService } from './perfil.service.js';
import { SetsService } from './sets.service.js';

@Module({
  controllers: [CatalogoController, EstudioController],
  providers: [
    CatalogoService,
    PerfilService,
    MusicaService,
    SetsService,
    FechasService,
  ],
  exports: [
    CatalogoService,
    PerfilService,
    MusicaService,
    SetsService,
    FechasService,
  ],
})
export class CatalogoModule {}
