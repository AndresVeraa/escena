// `pnpm creadores …`: códigos de fundador y verificación. Lo mismo se hace en /moderacion. En desarrollo, con la API apagada: la base local admite un solo programa.
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import { InvitacionesService } from '../invitaciones/invitaciones.module.js';
import { CreadoresService } from './creadores.service.js';

const AYUDA = `Uso:
  pnpm creadores codigo "Para quién es"   crea un código de fundador
  pnpm creadores codigos                  lista los códigos (sin mostrarlos)
  pnpm creadores pendientes               perfiles que esperan verificación
  pnpm creadores verificar direccion      aprueba escena.co/direccion
  pnpm creadores rechazar direccion       lo deja sin publicar`;

if (existsSync('.env')) process.loadEnvFile('.env');
const [accion, dato = ''] = process.argv.slice(2);
const dia = (f: Date) => f.toISOString().slice(0, 10);
const ACCIONES: Record<
  string,
  (
    c: CreadoresService,
    p: PerfilService,
    i: InvitacionesService,
  ) => Promise<string>
> = {
  codigo: async (_c, _p, i) =>
    `Código (cópialo ahora, no se vuelve a mostrar): ${await i.crear(dato.slice(0, 80))}`,
  codigos: async (_c, _p, i) =>
    (await i.listar())
      .map(
        (x) =>
          `${dia(x.creado)}  ${x.usadoEn ? `usado ${dia(x.usadoEn)}` : x.reservadoPor ? 'cuenta creada' : `vence ${dia(x.venceEn)}`}  ${x.nota}`,
      )
      .join('\n') || 'No hay códigos.',
  pendientes: async (_c, p) =>
    (await p.pendientes())
      .map(
        (a) => `${a.slug}  ${a.nombre} · ${a.roles.join(', ')} · ${a.ciudad}`,
      )
      .join('\n') || 'Nadie espera verificación.',
  verificar: async (c) =>
    (await c.verificar(dato))
      ? `${dato} ya es público.`
      : 'No existe ese perfil.',
  rechazar: async (c) =>
    (await c.rechazar(dato)) ? `${dato} quedó sin publicar.` : 'No existe.',
};

const accionElegida = accion ? ACCIONES[accion] : undefined;
if (!accionElegida) console.log(AYUDA);
else
  try {
    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error'],
      abortOnError: false,
    });
    console.log(
      await accionElegida(
        app.get(CreadoresService),
        app.get(PerfilService),
        app.get(InvitacionesService),
      ),
    );
    await app.close();
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'No se pudo.');
    process.exitCode = 1;
  }
