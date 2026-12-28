import {
  createParamDecorator,
  SetMetadata,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { EstadoCuenta, Rol } from '@escena/tipos';
import { VISITANTE, type Lector } from './lector.js';

/** Quién hace la petición. Sale de la base en cada petición, nunca del cliente. */
export type Sesion = {
  sesionId: string;
  usuarioId: string;
  nombreUsuario: string;
  correo: string;
  rol: Rol;
  estado: EstadoCuenta;
  dosPasos: boolean;
  /** Cuándo entró. */
  desde: Date;
  fechaNacimiento: string;
  mostrarExplicito: boolean;
};

/** El módulo de cuentas la implementa; la guardia solo conoce esta interfaz. */
export interface LectorSesion {
  leer(peticion: Request, respuesta: Response): Promise<Sesion | null>;
}
export const LECTOR_SESION = Symbol('LECTOR_SESION');

export type PeticionConSesion = Request & { sesion?: Sesion; lector?: Lector };

/** Entrega la sesión a la ruta: `@SesionActual() sesion: Sesion`. */
export const SesionActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): Sesion => {
    const { sesion } = contexto.switchToHttp().getRequest<PeticionConSesion>();
    if (!sesion) throw new UnauthorizedException();
    return sesion;
  },
);

/**
 * Quién mira, con o sin sesión: `@LectorActual() lector: Lector`. En una ruta pública
 * solo trae la sesión si la ruta usa @PublicaConLector(); si no, es un visitante.
 */
export const LectorActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): Lector =>
    contexto.switchToHttp().getRequest<PeticionConSesion>().lector ?? VISITANTE,
);

export const CLAVE_ROLES = 'roles';
/** Solo estos roles pueden usar la ruta. */
export const Roles = (...roles: Rol[]) => SetMetadata(CLAVE_ROLES, roles);

/** Quién modera. Un solo lugar para las rutas del panel. */
export const EQUIPO = ['moderador', 'administrador'] as const satisfies Rol[];
export const Equipo = () => Roles(...EQUIPO);
export const SoloAdministracion = () => Roles('administrador');

export const CLAVE_CUENTA_INACTIVA = 'permiteCuentaInactiva';
/**
 * La ruta también sirve para cuentas pendientes o bloqueadas (ver su estado, cerrar
 * sesión, descargar o borrar sus datos). El resto de la API les responde 403.
 */
export const PermiteCuentaInactiva = () =>
  SetMetadata(CLAVE_CUENTA_INACTIVA, true);
