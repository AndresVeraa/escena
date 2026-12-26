import { Module, type OnModuleInit } from '@nestjs/common';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { SocialModule } from '../social/social.module.js';
import { ColeccionController } from './coleccion.controller.js';
import { ColeccionService } from './coleccion.service.js';

/** Dueño de las canciones guardadas y las playlists. */
@Module({
  imports: [CatalogoModule, SocialModule],
  controllers: [ColeccionController],
  providers: [ColeccionService],
  exports: [ColeccionService],
})
export class ColeccionModule implements OnModuleInit {
  constructor(
    private readonly coleccion: ColeccionService,
    private readonly datos: DatosPersonales,
  ) {}

  onModuleInit(): void {
    this.datos.agregar((usuarioId) => this.coleccion.misDatos(usuarioId));
  }
}
