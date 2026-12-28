import type { Request } from 'express';
import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import {
  APIError,
  createAuthEndpoint,
  sessionMiddleware,
} from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import {
  CONTRASENA_MAXIMA,
  CONTRASENA_MINIMA,
  type EstadoCuenta,
  type Rol,
} from '@escena/tipos';
import type { BaseDatos } from '../base-datos/base-datos.js';
import { origenesPermitidos } from '../comun/acceso/guardia-origen.js';
import type { Entorno } from '../config/entorno.js';
import type { EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import type { ReporteErrores } from '../errores/reporte.js';
import {
  accesos,
  dosPasos,
  sesiones,
  usuarios,
  verificaciones,
} from './tablas.js';

const HORA = 60 * 60;
const DIA = 24 * HORA;

/** Encabezado interno con la IP que Nest ya comprobó. Lo que mande el cliente se ignora. */
const ENCABEZADO_IP = 'x-escena-ip';

const campoDelServidor = { required: true, input: false } as const;

/**
 * Cierra todas las sesiones de la cuenta y abre una nueva en este equipo, con cookie
 * nueva. Se usa al cambiar de rol: una sesión robada antes no hereda el permiso.
 */
const rotarSesion = {
  id: 'escena-rotar-sesion',
  endpoints: {
    rotarSesion: createAuthEndpoint(
      '/escena/rotar-sesion',
      { method: 'POST', use: [sessionMiddleware] },
      async (ctx) => {
        const { session } = ctx.context.session;
        const adaptador = ctx.context.internalAdapter;
        const user = await adaptador.findUserById(session.userId);
        if (!user) throw new APIError('UNAUTHORIZED');
        await adaptador.deleteUserSessions(session.userId);
        const nueva = await adaptador.createSession(session.userId, false, {
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
        });
        await setSessionCookie(ctx, { session: nueva, user });
        return ctx.json({ lista: true });
      },
    ),
  },
} satisfies BetterAuthPlugin;

/**
 * Better Auth hace la parte delicada: hash de contraseñas (scrypt), sesiones, cookies
 * y enlaces de un solo uso. No se exponen sus rutas: la API llama a sus funciones desde
 * rutas propias, validadas con zod y con las mismas guardias que todo lo demás.
 *
 * Google y Apple: la tabla "accesos" ya los admite. Al activarlos hay que pedir también
 * la fecha de nacimiento y la autorización de datos antes de crear la cuenta.
 */
export function crearAutenticacion(opciones: {
  db: BaseDatos;
  entorno: Entorno;
  secreto: string;
  correos: EnviadorCorreos;
  textos: TextosCorreos;
  reporte: ReporteErrores;
}) {
  const { db, entorno, secreto, correos, textos, reporte } = opciones;
  return betterAuth({
    appName: 'Escena',
    baseURL: entorno.WEB_ORIGIN,
    trustedOrigins: origenesPermitidos(entorno),
    secret: secreto,
    telemetry: { enabled: false },
    plugins: [
      rotarSesion,
      // App de códigos (TOTP) y 10 códigos de respaldo de un solo uso. La librería los
      // cifra, y bloquea la cuenta 15 minutos tras 10 códigos malos seguidos.
      twoFactor({
        issuer: 'Escena',
        schema: { user: { fields: { twoFactorEnabled: 'dosPasos' } } },
      }),
    ],
    // Solo errores, y limpios: los suyos traen la consulta completa, con correos.
    logger: {
      level: 'error',
      log: (_nivel, _mensaje, ...detalles: unknown[]) =>
        reporte.capturar(
          detalles.find((d) => d instanceof Error) ??
            new Error('Better Auth registró un error'),
          { metodo: 'TAREA', ruta: 'autenticacion' },
        ),
    },
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: usuarios,
        session: sesiones,
        account: accesos,
        verification: verificaciones,
        twoFactor: dosPasos,
      },
    }),
    user: {
      changeEmail: { enabled: true },
      additionalFields: {
        fechaNacimiento: { type: 'string', ...campoDelServidor },
        rol: { type: 'string', ...campoDelServidor },
        estado: { type: 'string', ...campoDelServidor },
        suspendida: { type: 'boolean', ...campoDelServidor },
        mostrarExplicito: { type: 'boolean', ...campoDelServidor },
      },
    },
    session: {
      expiresIn: 14 * DIA,
      updateAge: DIA,
      // Sin copia en la cookie: al revocar una sesión, deja de servir de inmediato.
      cookieCache: { enabled: false },
    },
    verification: { storeIdentifier: 'hashed' },
    emailAndPassword: {
      enabled: true,
      // Las cuentas se crean en CuentasService, junto con la prueba del consentimiento.
      disableSignUp: true,
      requireEmailVerification: true,
      minPasswordLength: CONTRASENA_MINIMA,
      maxPasswordLength: CONTRASENA_MAXIMA,
      resetPasswordTokenExpiresIn: HORA,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, token }) =>
        correos.enviar(textos.restablecer(user.email, token)),
      onPasswordReset: ({ user }) =>
        correos.enviar(textos.contrasenaCambiada(user.email)),
    },
    emailVerification: {
      expiresIn: DIA,
      sendVerificationEmail: ({ user, token }) =>
        correos.enviar(textos.confirmarCorreo(user.email, token)),
    },
    // Los límites son los de Escena (comun/limites), iguales en toda la API.
    rateLimit: { enabled: false },
    advanced: {
      cookiePrefix: 'escena',
      useSecureCookies: entorno.NODE_ENV === 'production',
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
      ipAddress: { ipAddressHeaders: [ENCABEZADO_IP] },
      database: { generateId: 'uuid' },
    },
  });
}

export type Autenticacion = ReturnType<typeof crearAutenticacion>;
export const AUTENTICACION = Symbol('AUTENTICACION');

export type UsuarioAutenticado = {
  id: string;
  name: string;
  email: string;
  fechaNacimiento: string;
  rol: Rol;
  estado: EstadoCuenta;
  twoFactorEnabled: boolean;
  suspendida: boolean;
  mostrarExplicito: boolean;
};

export const ipDe = (peticion: Request): string => peticion.ip ?? 'desconocida';

/** Solo lo que Better Auth necesita de la petición: cookie, navegador e IP comprobada. */
export function encabezadosPara(peticion: Request): Headers {
  const encabezados = new Headers();
  const { cookie, 'user-agent': navegador } = peticion.headers;
  if (cookie) encabezados.set('cookie', cookie);
  if (navegador) encabezados.set('user-agent', navegador.slice(0, 300));
  if (peticion.ip) encabezados.set(ENCABEZADO_IP, peticion.ip);
  return encabezados;
}
