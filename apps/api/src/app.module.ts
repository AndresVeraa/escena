import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GuardiaRutasPublicas } from './comun/guardia-rutas-publicas.js';
import { SaludModule } from './salud/salud.module.js';

@Module({
  imports: [SaludModule],
  providers: [{ provide: APP_GUARD, useClass: GuardiaRutasPublicas }],
})
export class AppModule {}
