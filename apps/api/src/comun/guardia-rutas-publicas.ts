import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CLAVE_RUTA_PUBLICA } from './publica.decorator.js';

/**
 * Guardia global: nada se permite por defecto.
 * Mientras no exista el inicio de sesión (Better Auth), solo pasan las rutas
 * marcadas con @Publica(); cualquier otra responde 401.
 */
@Injectable()
export class GuardiaRutasPublicas implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const esPublica = this.reflector.getAllAndOverride<boolean>(
      CLAVE_RUTA_PUBLICA,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (esPublica) return true;
    throw new UnauthorizedException();
  }
}
