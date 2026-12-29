import { createHmac } from 'node:crypto';
import type { DynamicModule, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import {
  VERSION_CONSENTIMIENTO_CREADOR,
  VERSION_CONSENTIMIENTO_REGISTRO,
  type CorreoDesarrollo,
  type PropositoMedio,
  type ResultadoAudio,
  type Trabajo,
} from '@escena/tipos';
import { AppModule } from '../src/app.module.js';
import { BASE_DATOS, type BaseDatos } from '../src/base-datos/base-datos.js';
import { ENTORNO, leerEntorno, type Entorno } from '../src/config/entorno.js';
import { SECRETO, secretoDelWorker } from '../src/config/secreto.js';
import { InvitacionesService } from '../src/invitaciones/invitaciones.module.js';
import { configurarApp } from '../src/configurar-app.js';
import type { BandejaDesarrollo } from '../src/correos/bandeja-desarrollo.js';
import { CORREOS } from '../src/correos/correos.js';
import { EquipoService } from '../src/cuentas/equipo.service.js';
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
  cambios: { token: symbol; valor: unknown }[] = [],
) {
  const entorno = leerEntorno({
    NODE_ENV: 'test',
    WEB_ORIGIN: ORIGEN_WEB,
    TRUST_PROXY: '1',
    CARPETA_DATOS: 'memoria',
    ...variables,
  });
  const armado = Test.createTestingModule({
    imports: [AppModule, ...extras],
  })
    .overrideProvider(ENTORNO)
    .useValue(entorno);
  for (const { token, valor } of cambios)
    armado.overrideProvider(token).useValue(valor);
  const modulo = await armado.compile();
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

type Metodo = 'get' | 'post' | 'put' | 'patch' | 'delete';

type Opciones = {
  cuerpo?: unknown;
  cookie?: string;
  /** Secreto del worker. */
  bearer?: string;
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
    {
      cuerpo,
      cookie,
      bearer,
      ip = nuevaIp(),
      origen = ORIGEN_WEB,
    }: Opciones = {},
  ) {
    let r = request(this.app.getHttpServer())
      [metodo](ruta)
      .set('X-Forwarded-For', ip);
    if (origen) r = r.set('Origin', origen);
    if (cookie) r = r.set('Cookie', cookie);
    if (bearer) r = r.set('Authorization', `Bearer ${bearer}`);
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

  /** Una cuenta nueva convertida en creador. Con código queda verificada. */
  async creador(
    nombre: string,
    { roles = ['artista'], verificado = true } = {},
  ): Promise<Creador> {
    const cookie = await this.conSesion(nombre);
    const r = await this.pedir('post', '/estudio/solicitud', {
      cookie,
      cuerpo: solicitudCreador(nombre, {
        roles,
        ...(verificado
          ? { codigo: await this.app.get(InvitacionesService).crear('') }
          : {}),
      }),
    }).expect(201);
    return { cookie: cookieDe(r), id: r.body.id, slug: nombre };
  }

  /** Sube un archivo como lo hace la web, y opcionalmente lo procesa como el worker. */
  async medio(
    cookie: string,
    proposito: PropositoMedio,
    { procesar = true, resultado = {} as object } = {},
  ): Promise<string> {
    const contenido = 'contenido de prueba';
    const { body: subida } = await this.pedir('post', '/estudio/medios', {
      cookie,
      cuerpo: {
        proposito,
        nombre: 'mi_archivo-1.wav',
        tamano: contenido.length,
      },
    }).expect(201);
    for (const parte of subida.faltan)
      await this.pedir('put', parte.url.replace('/api', ''))
        .set('Content-Type', 'application/octet-stream')
        .send(contenido)
        .expect(200);
    await this.pedir('post', `/estudio/medios/${subida.id}/completar`, {
      cookie,
    }).expect(204);
    if (procesar) await this.procesar(resultado);
    return subida.id;
  }

  get secretoWorker(): string {
    return secretoDelWorker(
      this.app.get<Entorno>(ENTORNO),
      this.app.get<string>(SECRETO),
    );
  }

  /** Hace de worker con el siguiente trabajo. */
  async procesar(cambios: object = {}): Promise<Trabajo> {
    const bearer = this.secretoWorker;
    const { body: trabajo } = await this.pedir(
      'post',
      '/interno/medios/tomar',
      { bearer, origen: null },
    ).expect(200);
    await this.pedir('post', `/interno/medios/${trabajo.id}/listo`, {
      bearer,
      origen: null,
      cuerpo: {
        intento: trabajo.intento,
        resultado:
          trabajo.proposito === 'imagen'
            ? RESULTADO_IMAGEN
            : { ...RESULTADO_AUDIO, ...cambios },
      },
    }).expect(204);
    return trabajo;
  }

  /** Una cuenta del equipo, con los dos pasos activados y la sesión abierta. */
  async equipo(
    nombre: string,
    rol: 'moderador' | 'administrador' = 'moderador',
  ): Promise<{ cookie: string; uri: string; codigos: string[]; id: string }> {
    await this.conSesion(nombre);
    const { id } = await this.app
      .get(EquipoService)
      .nombrar({ nombreUsuario: nombre }, rol);
    const primera = await this.ingresar(nombre);
    const { body } = await this.pedir('post', '/cuentas/yo/dos-pasos', {
      cookie: primera,
      cuerpo: { contrasena: CONTRASENA },
    }).expect(201);
    const r = await this.pedir('post', '/cuentas/yo/dos-pasos/confirmar', {
      cookie: primera,
      cuerpo: { codigo: codigoDeApp(body.uri) },
    }).expect(204);
    return { cookie: cookieDe(r), uri: body.uri, codigos: body.codigos, id };
  }

  async usuario(nombre: string) {
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.name, nombre));
    return u;
  }
}

/** Lo que mostraría la app de códigos (TOTP, RFC 6238). */
export function codigoDeApp(uri: string, ahora = Date.now()): string {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = new URL(uri).searchParams
    .get('secret')!
    .replace(/=/g, '')
    .split('')
    .map((l) => letras.indexOf(l).toString(2).padStart(5, '0'))
    .join('');
  const clave = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)),
  );
  const cuenta = Buffer.alloc(8);
  cuenta.writeBigUInt64BE(BigInt(Math.floor(ahora / 30_000)));
  const h = createHmac('sha1', clave).update(cuenta).digest();
  const n = h.readUInt32BE(h.at(-1)! & 15) & 0x7fffffff;
  return String(n % 1_000_000).padStart(6, '0');
}

export type Creador = { cookie: string; id: string; slug: string };

const calidadDePrueba = (ancho: number) => ({
  ancho,
  cabecera: 700,
  segmentos: [
    [6, 1000, 700],
    [4.5, 800, 1700],
  ] as [number, number, number][],
});
export const RESULTADO_AUDIO = {
  clase: 'audio',
  duracionSegundos: 60,
  archivos: [
    'alta.m4a',
    'hls-96.mp4',
    'hls-160.mp4',
    'hls-256.mp4',
    'envolvente.json',
  ],
  hls: {
    '96': calidadDePrueba(100_000),
    '160': calidadDePrueba(165_000),
    '256': calidadDePrueba(262_000),
  },
  bpm: 98,
  tonalidad: 'la-menor',
  avisos: [{ tipo: 'silencio-inicio', segundos: 3 }],
  picos: [0.2, 0.9],
  titulo: null,
  colores: null,
} satisfies ResultadoAudio;
const RESULTADO_IMAGEN = {
  clase: 'imagen',
  archivos: ['imagen.webp'],
  ancho: 1000,
  alto: 1000,
  colores: { primario: '#112233', secundario: '#445566' },
};

export const solicitudCreador = (nombre: string, cambios: object = {}) => ({
  nombre: `Creador ${nombre}`,
  direccion: nombre,
  roles: ['artista'],
  ciudad: 'Cúcuta',
  generos: ['Rap'],
  independiente: true,
  derechos: true,
  datos: true,
  versionConsentimiento: VERSION_CONSENTIMIENTO_CREADOR,
  ...cambios,
});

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
