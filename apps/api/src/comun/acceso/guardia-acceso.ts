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
import type { Rol } from '@escena/tipos';
import { CLAVE_CON_LECTOR, CLAVE_RUTA_PUBLICA } from '../publica.decorator.js';
import { lectorDe } from './lector.js';
import {
  CLAVE_CUENTA_INACTIVA,
  CLAVE_ROLES,
  LECTOR_SESION,
  type LectorSesion,
  type PeticionConSesion,
} from './sesion.js';

const ROLES_CON_DOS_PASOS: readonly Rol[] = ['moderador', 'administrador'];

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
      throw new ForbiddenException({
        message: 'Tu cuenta todavía no está activa.',
        codigo:
          sesion.estado === 'pendiente'
            ? 'cuenta-pendiente'
            : 'cuenta-bloqueada',
      });
    }

    const roles = marca<Rol[]>(CLAVE_ROLES);
    if (roles) {
      const permitido =
        roles.includes(sesion.rol) &&
        // Moderar exige la verificación en dos pasos activa.
        (!ROLES_CON_DOS_PASOS.includes(sesion.rol) || sesion.dosPasos);
      if (!permitido) throw new ForbiddenException();
    }

    peticion.sesion = sesion;
    return true;
  }
}
