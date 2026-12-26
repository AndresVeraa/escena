import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { ComentariosService } from './comentarios.service.js';
import { NotificacionesService } from './notificaciones.service.js';
import { PublicacionesService } from './publicaciones.service.js';
import { SeguidosService } from './seguidos.service.js';
import { SocialController } from './social.controller.js';
import {
  comentarios,
  notificaciones,
  reaccionesComentarios,
  reaccionesPublicaciones,
  seguidos,
} from './tablas.js';

@Module({
  imports: [CatalogoModule],
  controllers: [SocialController],
  providers: [
    SeguidosService,
    PublicacionesService,
    ComentariosService,
    NotificacionesService,
  ],
  exports: [SeguidosService, PublicacionesService, ComentariosService],
})
export class SocialModule implements OnModuleInit {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
    private readonly datos: DatosPersonales,
  ) {}

  onModuleInit(): void {
    this.datos.agregar((usuarioId) => this.misDatos(usuarioId));
  }

  private async misDatos(usuarioId: string) {
    const sigue = await this.db
      .select()
      .from(seguidos)
      .where(eq(seguidos.usuarioId, usuarioId));
    const nombres = await this.catalogo.resumenes(
      sigue.map((s) => s.artistaId),
    );
    return {
      artistasQueSigues: sigue.map((s) => ({
        artista: nombres.get(s.artistaId)?.nombre,
        desde: s.desde,
      })),
      comentarios: await this.db
        .select({
          publicacion: comentarios.publicacionId,
          texto: comentarios.texto,
          fecha: comentarios.fecha,
        })
        .from(comentarios)
        .where(eq(comentarios.usuarioId, usuarioId)),
      reaccionesAPublicaciones: await this.db
        .select({
          publicacion: reaccionesPublicaciones.publicacionId,
          fecha: reaccionesPublicaciones.fecha,
        })
        .from(reaccionesPublicaciones)
        .where(eq(reaccionesPublicaciones.usuarioId, usuarioId)),
      reaccionesAComentarios: await this.db
        .select({
          comentario: reaccionesComentarios.comentarioId,
          fecha: reaccionesComentarios.fecha,
        })
        .from(reaccionesComentarios)
        .where(eq(reaccionesComentarios.usuarioId, usuarioId)),
      notificaciones: await this.db
        .select({
          tipo: notificaciones.tipo,
          fecha: notificaciones.fecha,
          leida: notificaciones.leida,
        })
        .from(notificaciones)
        .where(eq(notificaciones.usuarioId, usuarioId)),
    };
  }
}
