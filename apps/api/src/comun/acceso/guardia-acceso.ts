import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { CodigoError, EstadoCuenta, Rol } from '@escena/tipos';
import { CLAVE_CON_LECTOR, CLAVE_RUTA_PUBLICA } from '../publica.decorator.js';
import { lectorDe } from './lector.js';
import {
  CLAVE_CUENTA_INACTIVA,
  CLAVE_ROLES,
  EQUIPO,
  LECTOR_SESION,
  type LectorSesion,
  type PeticionConSesion,
} from './sesion.js';

const DEL_EQUIPO: readonly Rol[] = EQUIPO;
/** Moderar exige haber entrado (con los dos pasos) hace poco, no hace dos semanas. */
const HORAS_PARA_MODERAR = 12;

const CUENTA_INACTIVA: Record<
  Exclude<EstadoCuenta, 'activa'>,
  { message: string; codigo: CodigoError }
> = {
  pendiente: {
    message: 'Tu cuenta todavía no está activa.',
    codigo: 'cuenta-pendiente',
  },
  bloqueada: {
    message: 'Tu cuenta todavía no está activa.',
    codigo: 'cuenta-bloqueada',
  },
  suspendida: {
    message: 'Tu cuenta está suspendida.',
    codigo: 'cuenta-suspendida',
  },
};

/**
 * Guardia global: nada se permite por defecto (docs/seguridad.md, sección 1).
 * 1. Las rutas @Publica() pasan sin sesión. 2. Las demás exigen sesión (401).
 * 3. La cuenta debe estar activa y tener el rol pedido (403).
 */
@Injectable()
export class GuardiaAcceso implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(LECTOR_SESION) private readonly lector: LectorSesion,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const marca = <T>(clave: string) =>
      this.reflector.getAllAndOverride<T | undefined>(clave, [
        contexto.getHandler(),
        contexto.getClass(),
      ]);
    const publica = marca<boolean>(CLAVE_RUTA_PUBLICA);
    if (publica && !marca<boolean>(CLAVE_CON_LECTOR)) return true;

    const http = contexto.switchToHttp();
    const peticion = http.getRequest<PeticionConSesion>();
    const sesion = await this.lector.leer(
      peticion,
      http.getResponse<Response>(),
    );
    peticion.lector = lectorDe(sesion);
    if (publica) return true;
    if (!sesion) throw new UnauthorizedException();

    if (sesion.estado !== 'activa' && !marca<boolean>(CLAVE_CUENTA_INACTIVA)) {
      throw new ForbiddenException(CUENTA_INACTIVA[sesion.estado]);
    }

    const roles = marca<Rol[]>(CLAVE_ROLES);
    if (roles) {
      if (!roles.includes(sesion.rol)) throw new ForbiddenException();
      if (DEL_EQUIPO.includes(sesion.rol)) {
        if (!sesion.dosPasos)
          throw new ForbiddenException({
            message: 'Activa la verificación en dos pasos para moderar.',
            codigo: 'faltan-dos-pasos' satisfies CodigoError,
          });
        if (
          Date.now() - sesion.desde.getTime() >
          HORAS_PARA_MODERAR * 60 * 60_000
        )
          throw new ForbiddenException({
            message: 'Por seguridad, vuelve a entrar para moderar.',
            codigo: 'sesion-vieja' satisfies CodigoError,
          });
      }
    }

    peticion.sesion = sesion;
    return true;
  }
}
