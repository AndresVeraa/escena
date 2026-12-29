import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Request } from 'express';
import { and, count, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import {
  idSchema,
  nuevaFallaSchema,
  type ConId,
  type Falla,
  type NuevaFalla,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Equipo, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { RONDA_MS } from '../comun/actividad.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { TareaPeriodica } from '../comun/tarea-periodica.js';
import { EquipoService } from '../cuentas/equipo.service.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { fallas } from './tablas.js';

const LIMITE: Regla = { maximo: 20, minutos: 24 * 60 };
const DIAS_RESUELTAS = 180;

@Injectable()
export class FallasService
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy
{
  private readonly limpieza: TareaPeriodica;

  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(REPORTE_ERRORES) reporte: ReporteErrores,
    private readonly equipo: EquipoService,
    private readonly limites: Limites,
    private readonly datos: DatosPersonales,
  ) {
    this.limpieza = new TareaPeriodica(
      'fallas-viejas',
      RONDA_MS,
      () => this.borrarViejas(),
      reporte,
    );
  }

  onModuleInit(): void {
    this.datos.agregar(async (usuarioId) => ({
      fallasQueContaste: await this.db
        .select({
          texto: fallas.texto,
          pagina: fallas.pagina,
          equipo: fallas.equipo,
          fecha: fallas.creada,
        })
        .from(fallas)
        .where(eq(fallas.usuarioId, usuarioId)),
    }));
  }
  onApplicationBootstrap(): void {
    this.limpieza.arrancar();
  }
  onModuleDestroy(): Promise<void> {
    return this.limpieza.parar();
  }

  async contar(
    usuarioId: string,
    { texto, pagina, pantalla }: NuevaFalla,
    navegador: string,
  ): Promise<void> {
    await this.limites.exigir('contar-falla', usuarioId, LIMITE);
    await this.db.insert(fallas).values({
      usuarioId,
      texto,
      pagina,
      equipo: `${pantalla} · ${navegador.slice(0, 300)}`,
    });
  }

  /** Primero las que faltan. */
  async listar(): Promise<Falla[]> {
    const filas = await this.db
      .select()
      .from(fallas)
      .orderBy(sql`${fallas.resueltaEn} is not null`, desc(fallas.creada))
      .limit(200);
    const nombres = await this.equipo.nombres(filas.map((f) => f.usuarioId));
    return filas.map((f) => ({
      id: f.id,
      texto: f.texto,
      pagina: f.pagina,
      equipo: f.equipo,
      usuario: nombres.get(f.usuarioId) ?? '',
      creada: f.creada.toISOString(),
      resueltaEn: f.resueltaEn?.toISOString() ?? null,
    }));
  }

  async cuantasFaltan(): Promise<number> {
    const [fila] = await this.db
      .select({ n: count() })
      .from(fallas)
      .where(isNull(fallas.resueltaEn));
    return fila?.n ?? 0;
  }

  async resolver(id: string): Promise<void> {
    const [f] = await this.db
      .update(fallas)
      .set({ resueltaEn: new Date() })
      .where(and(eq(fallas.id, id), isNull(fallas.resueltaEn)))
      .returning({ id: fallas.id });
    if (!f) throw new NotFoundException('Esa falla ya estaba resuelta.');
  }

  async borrarViejas(ahora = new Date()): Promise<void> {
    const limite = new Date(ahora.getTime() - DIAS_RESUELTAS * 86_400_000);
    await this.db.delete(fallas).where(lt(fallas.resueltaEn, limite));
  }
}

@Controller()
export class FallasController {
  constructor(private readonly fallas: FallasService) {}

  @Post('fallas')
  @HttpCode(HttpStatus.NO_CONTENT)
  contar(
    @Body({ schema: nuevaFallaSchema }) datos: NuevaFalla,
    @SesionActual() { usuarioId }: Sesion,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.fallas.contar(
      usuarioId,
      datos,
      peticion.headers['user-agent'] ?? '',
    );
  }

  @Equipo()
  @Get('moderacion/fallas')
  listar(): Promise<Falla[]> {
    return this.fallas.listar();
  }

  @Equipo()
  @Post('moderacion/fallas/:id/resuelta')
  @HttpCode(HttpStatus.NO_CONTENT)
  resolver(@Param({ schema: idSchema }) { id }: ConId): Promise<void> {
    return this.fallas.resolver(id);
  }
}

@Module({
  controllers: [FallasController],
  providers: [FallasService],
  exports: [FallasService],
})
export class FallasModule {}
