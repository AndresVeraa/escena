// `pnpm moderadores …`: la primera cuenta de administración. Se hace en el computador (o en
// la consola del servidor) para que nadie pueda darse ese permiso desde la web.
// En desarrollo, con la API apagada: la base local admite un solo programa.
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { EquipoService } from '../cuentas/equipo.service.js';
import { RegistroService } from './registro.service.js';

const AYUDA = `Uso:
  pnpm moderadores administrador correo   da el permiso de administración a esa cuenta
  pnpm moderadores quitar-pasos correo    si perdió el teléfono y los códigos de respaldo
  pnpm moderadores equipo                 lista el equipo

La cuenta tiene que existir, con el correo confirmado, y no ser de creador.`;

if (existsSync('.env')) process.loadEnvFile('.env');
const [accion, dato = ''] = process.argv.slice(2);
const correo = dato.trim().toLowerCase();
const COMANDO = {
  usuarioId: '00000000-0000-0000-0000-000000000000',
  nombreUsuario: 'comando del servidor',
};
type Accion = (
  e: EquipoService,
  anotar: (accion: string, detalle?: string) => Promise<void>,
) => Promise<string>;
const ACCIONES: Record<string, Accion> = {
  administrador: async (e, anotar) => {
    const { nombreUsuario } = await e.nombrar({ correo }, 'administrador');
    await anotar('Nombró a alguien para administrar', `@${nombreUsuario}`);
    return `Listo. @${nombreUsuario} debe entrar otra vez y abrir /moderacion para activar los dos pasos.`;
  },
  'quitar-pasos': async (e, anotar) => {
    if (!(await e.quitarDosPasos(correo)))
      return 'Esa cuenta no existe o no es del equipo.';
    await anotar('Quitó los dos pasos de una cuenta del equipo');
    return 'Listo. Al entrar tendrá que activar los dos pasos otra vez.';
  },
  equipo: async (e) =>
    (await e.miembros(''))
      .map(
        (m) =>
          `@${m.nombreUsuario}  ${m.rol}  ${m.dosPasos ? 'con dos pasos' : 'SIN dos pasos: no puede moderar'}`,
      )
      .join('\n') || 'Todavía no hay nadie.',
};

const elegida = accion ? ACCIONES[accion] : undefined;
if (!elegida) console.log(AYUDA);
else
  try {
    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error'],
      abortOnError: false,
    });
    const registro = app.get(RegistroService);
    console.log(
      await elegida(app.get(EquipoService), (que, detalle) =>
        registro.anotar(app.get<BaseDatos>(BASE_DATOS), COMANDO, {
          accion: que,
          detalle,
        }),
      ),
    );
    await app.close();
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'No se pudo.');
    process.exitCode = 1;
  }
