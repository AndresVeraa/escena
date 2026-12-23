import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { ENTORNO, type Entorno } from '../../config/entorno.js';

export const origenesPermitidos = (entorno: Entorno): string[] => [
  new URL(entorno.WEB_ORIGIN).origin,
  ...entorno.ORIGENES_DESARROLLO,
];

const SOLO_LECTURA = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Protección CSRF: otra página no puede hacer que tu navegador cambie algo en Escena.
 * El navegador siempre dice desde qué sitio sale la petición (Origin) y esa página no
 * puede falsificarlo. Se suma a la cookie SameSite=Lax.
 */
@Injectable()
export class GuardiaOrigen implements CanActivate {
  private readonly permitidos: Set<string>;

  constructor(@Inject(ENTORNO) entorno: Entorno) {
    this.permitidos = new Set(origenesPermitidos(entorno));
  }

  canActivate(contexto: ExecutionContext): boolean {
    const peticion = contexto.switchToHttp().getRequest<Request>();
    if (SOLO_LECTURA.has(peticion.method)) return true;
    const origen = peticion.headers.origin;
    if (origen !== undefined) {
      if (this.permitidos.has(origen)) return true;
      throw new ForbiddenException();
    }
    // Sin Origin no es un navegador normal. Si trae cookies, no se le cree.
    if (peticion.headers.cookie !== undefined) throw new ForbiddenException();
    return true;
  }
}
