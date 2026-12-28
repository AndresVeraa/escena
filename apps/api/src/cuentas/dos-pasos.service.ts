import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { APIError } from 'better-auth/api';
import type { CodigoError, Ingreso, InicioDosPasos } from '@escena/tipos';
import { EQUIPO, type Sesion } from '../comun/acceso/sesion.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import {
  AUTENTICACION,
  encabezadosPara,
  type Autenticacion,
} from './autenticacion.js';
import { copiarCookies } from './lector-sesion.js';
import { TEXTOS_CORREOS } from './textos-correos.js';

const INTENTOS: Regla = { maximo: 5, minutos: 15 };
/** Un código vale un minuto y medio como mucho: en ese tiempo no se acepta dos veces. */
const UNA_VEZ: Regla = { maximo: 1, minutos: 3 };

const error = (codigo: CodigoError, message: string) =>
  new ForbiddenException({ codigo, message });
const INCORRECTO = 'Ese código no es correcto o ya venció.';

/** Verificación en dos pasos. Obligatoria para el equipo de moderación. */
@Injectable()
export class DosPasosService {
  constructor(
    @Inject(AUTENTICACION) private readonly auth: Autenticacion,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly limites: Limites,
  ) {}

  /**
   * La contraseña ya fue correcta, pero todavía no hay sesión: Better Auth solo entregó
   * una cookie para el segundo paso. Se usa aquí mismo y nunca llega al navegador.
   */
  async completarIngreso(
    { correo, codigo }: Ingreso,
    delPrimerPaso: Headers,
    peticion: Request,
    respuesta: Response,
  ): Promise<void> {
    if (!codigo)
      throw error('falta-codigo', 'Escribe el código de tu app para entrar.');
    await this.limites.exigir('segundo-paso', correo, INTENTOS);
    // Solo esa cookie: una sesión anterior del navegador no puede ocupar su lugar.
    const headers = encabezadosPara(peticion);
    headers.set(
      'cookie',
      delPrimerPaso
        .getSetCookie()
        .map((c) => c.split(';')[0]!)
        .filter((c) => !c.endsWith('='))
        .join('; '),
    );
    const pedido = {
      body: { code: codigo },
      headers,
      returnHeaders: true,
    } as const;
    try {
      const esDeApp = /^\d{6}$/.test(codigo);
      if (
        esDeApp &&
        !(await this.limites.consumir(
          'codigo-usado',
          `${correo}|${codigo}`,
          UNA_VEZ,
        ))
      )
        throw error('codigo-incorrecto', INCORRECTO);
      const { headers: nuevos } = esDeApp
        ? await this.auth.api.verifyTOTP(pedido)
        : await this.auth.api.verifyBackupCode(pedido);
      copiarCookies(nuevos, respuesta);
    } catch (e) {
      if (!(e instanceof APIError) || e.statusCode >= 500) throw e;
      throw error('codigo-incorrecto', INCORRECTO);
    }
    await this.limites.reiniciar('segundo-paso', correo);
  }

  /** Devuelve la clave para la app y los códigos de respaldo. Se muestran una sola vez. */
  async iniciar(
    sesion: Sesion,
    contrasena: string,
    peticion: Request,
  ): Promise<InicioDosPasos> {
    if (!(EQUIPO as readonly string[]).includes(sesion.rol))
      throw new ForbiddenException();
    if (sesion.dosPasos)
      throw new ConflictException('Ya tienes activada la verificación.');
    const r = await this.auth.api.enableTwoFactor({
      body: { password: contrasena, method: 'totp' },
      headers: encabezadosPara(peticion),
    });
    if (r.method !== 'totp') throw new Error('Se esperaba una app de códigos.');
    return { uri: r.totpURI, codigos: r.backupCodes };
  }

  /** Se activa solo cuando la app ya funciona: así nadie se queda por fuera. */
  async confirmar(
    sesion: Sesion,
    codigo: string,
    peticion: Request,
    respuesta: Response,
  ): Promise<void> {
    if (sesion.dosPasos)
      throw new ConflictException('Ya tienes activada la verificación.');
    await this.limites.exigir('segundo-paso', sesion.correo, INTENTOS);
    try {
      const { headers } = await this.auth.api.verifyTOTP({
        body: { code: codigo },
        headers: encabezadosPara(peticion),
        returnHeaders: true,
      });
      copiarCookies(headers, respuesta);
    } catch (e) {
      if (!(e instanceof APIError) || e.statusCode >= 500) throw e;
      throw new BadRequestException({
        message: INCORRECTO,
        codigo: 'codigo-incorrecto' satisfies CodigoError,
      });
    }
    await this.limites.reiniciar('segundo-paso', sesion.correo);
    await this.correos.enviar(this.textos.dosPasosActivado(sesion.correo));
  }

  /** Reemplaza los de respaldo; los anteriores dejan de servir. */
  async nuevosCodigos(
    sesion: Sesion,
    contrasena: string,
    peticion: Request,
  ): Promise<string[]> {
    if (!sesion.dosPasos) throw new ForbiddenException();
    const { backupCodes } = await this.auth.api.generateBackupCodes({
      body: { password: contrasena },
      headers: encabezadosPara(peticion),
    });
    await this.correos.enviar(this.textos.codigosCambiados(sesion.correo));
    return backupCodes;
  }
}
