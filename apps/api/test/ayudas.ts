import type { DynamicModule, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import {
  VERSION_CONSENTIMIENTO_REGISTRO,
  type CorreoDesarrollo,
} from '@escena/tipos';
import { AppModule } from '../src/app.module.js';
import { BASE_DATOS, type BaseDatos } from '../src/base-datos/base-datos.js';
import { ENTORNO, leerEntorno } from '../src/config/entorno.js';
import { configurarApp } from '../src/configurar-app.js';
import type { BandejaDesarrollo } from '../src/correos/bandeja-desarrollo.js';
import { CORREOS } from '../src/correos/correos.js';
import { usuarios } from '../src/cuentas/tablas.js';
import { ALMACEN, type Almacen } from '../src/archivos/almacen.js';
import {
  CONTRASENA_DE_PRUEBA,
  correoDePrueba,
  nacimientoParaEdad,
  sembrar,
} from '../src/semilla/semilla.js';

export const ORIGEN_WEB = 'http://localhost:3000';
export const CONTRASENA = 'rio pamplonita 7';

/** La API completa, con una base nueva en memoria. */
export async function crearApp(
  variables: NodeJS.ProcessEnv = {},
  extras: (Type | DynamicModule)[] = [],
) {
  const entorno = leerEntorno({
    NODE_ENV: 'test',
    WEB_ORIGIN: ORIGEN_WEB,
    TRUST_PROXY: '1',
    CARPETA_DATOS: 'memoria',
    ...variables,
  });
  const modulo = await Test.createTestingModule({
    imports: [AppModule, ...extras],
  })
    .overrideProvider(ENTORNO)
    .useValue(entorno)
    .compile();
  const app = modulo.createNestApplication<NestExpressApplication>({
    bodyParser: false,
  });
  configurarApp(app, entorno);
  await app.init();
  return new Prueba(app);
}

let ipFalsa = 0;
/** Cada petición sale de una IP distinta, salvo que la prueba fije una. */
export const nuevaIp = () =>
  `203.0.${Math.floor(++ipFalsa / 250)}.${(ipFalsa % 250) + 1}`;

type Metodo = 'get' | 'post' | 'patch' | 'delete';

type Opciones = {
  cuerpo?: unknown;
  cookie?: string;
  ip?: string;
  /** null: sin encabezado Origin. */
  origen?: string | null;
};

export class Prueba {
  readonly db: BaseDatos;
  constructor(readonly app: NestExpressApplication) {
    this.db = app.get<BaseDatos>(BASE_DATOS);
  }

  cerrar = () => this.app.close();

  /** Los artistas y las cuentas de ejemplo. */
  sembrar = () => sembrar(this.db, this.app.get<Almacen>(ALMACEN));

  /** Entra con una de las cuentas de ejemplo (después de sembrar). */
  async como(persona: string): Promise<string> {
    const r = await this.pedir('post', '/cuentas/ingresar', {
      cuerpo: {
        correo: correoDePrueba(persona),
        contrasena: CONTRASENA_DE_PRUEBA,
      },
    }).expect(204);
    return cookieDe(r);
  }

  /** Lee algo y devuelve el cuerpo de la respuesta. */
  async leer<T = any>(ruta: string, cookie?: string): Promise<T> {
    return (await this.pedir('get', ruta, { cookie }).expect(200)).body as T;
  }

  /** Una petición como la haría el navegador desde la web de Escena. */
  pedir(
    metodo: Metodo,
    ruta: string,
    { cuerpo, cookie, ip = nuevaIp(), origen = ORIGEN_WEB }: Opciones = {},
  ) {
    let r = request(this.app.getHttpServer())
      [metodo](ruta)
      .set('X-Forwarded-For', ip);
    if (origen) r = r.set('Origin', origen);
    if (cookie) r = r.set('Cookie', cookie);
    return cuerpo === undefined ? r : r.send(cuerpo as object);
  }

  correos(para: string): Promise<CorreoDesarrollo[]> {
    return this.app.get<BandejaDesarrollo>(CORREOS).listar(para);
  }

  /** El código del enlace en el último correo a esa persona (opcional: por asunto). */
  async codigo(para: string, asunto = ''): Promise<string> {
    const correo = (await this.correos(para)).find((c) =>
      c.asunto.includes(asunto),
    );
    const codigo = correo?.boton?.url.split('#')[1];
    if (!codigo) throw new Error(`No hay enlace para ${para} (${asunto})`);
    return codigo;
  }

  registrar(nombre: string, edad = 25, cambios: object = {}) {
    return this.pedir('post', '/cuentas/registro', {
      cuerpo: datosRegistro(nombre, edad, cambios),
    });
  }

  async ingresar(nombre: string, contrasena = CONTRASENA): Promise<string> {
    const r = await this.pedir('post', '/cuentas/ingresar', {
      cuerpo: { correo: `${nombre}@correo.com`, contrasena },
    }).expect(204);
    return cookieDe(r);
  }

  /** Crea la cuenta, confirma el correo y entra. Devuelve la cookie. */
  async conSesion(nombre: string, edad = 25): Promise<string> {
    await this.registrar(nombre, edad).expect(202);
    await this.pedir('post', '/cuentas/verificar-correo', {
      cuerpo: { token: await this.codigo(`${nombre}@correo.com`, 'Confirma') },
    }).expect(204);
    return this.ingresar(nombre);
  }

  async usuario(nombre: string) {
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.name, nombre));
    return u;
  }
}

export const cookieDe = (r: request.Response): string =>
  ((r.headers['set-cookie'] ?? []) as unknown as string[])
    .map((c) => c.split(';')[0])
    .join('; ');

export const datosRegistro = (nombre: string, edad = 25, cambios = {}) => ({
  nombreUsuario: nombre,
  correo: `${nombre}@correo.com`,
  contrasena: CONTRASENA,
  fechaNacimiento: nacimientoParaEdad(edad),
  acepta: true,
  versionConsentimiento: VERSION_CONSENTIMIENTO_REGISTRO,
  ...(edad >= 14 && edad < 18
    ? {
        acudiente: {
          nombre: 'María Gómez',
          correo: `mama-${nombre}@correo.com`,
          parentesco: 'madre',
        },
      }
    : {}),
  ...cambios,
});
