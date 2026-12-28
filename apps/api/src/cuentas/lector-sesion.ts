import { Inject, Injectable } from '@nestjs/common';
import type { EstadoCuenta } from '@escena/tipos';
import type { Request, Response } from 'express';
import type { LectorSesion, Sesion } from '../comun/acceso/sesion.js';
import {
  AUTENTICACION,
  encabezadosPara,
  type Autenticacion,
  type UsuarioAutenticado,
} from './autenticacion.js';

export function copiarCookies(origen: Headers, respuesta: Response): void {
  for (const cookie of origen.getSetCookie())
    respuesta.append('Set-Cookie', cookie);
}

/** Una cuenta bloqueada por su acudiente sigue bloqueada aunque además esté suspendida. */
export const estadoVisible = (u: {
  estado: EstadoCuenta;
  suspendida: boolean;
}): EstadoCuenta =>
  u.suspendida && u.estado === 'activa' ? 'suspendida' : u.estado;

@Injectable()
export class LectorSesionBetterAuth implements LectorSesion {
  constructor(@Inject(AUTENTICACION) private readonly auth: Autenticacion) {}

  async leer(peticion: Request, respuesta: Response): Promise<Sesion | null> {
    if (!peticion.headers.cookie) return null;
    const { response, headers } = await this.auth.api.getSession({
      headers: encabezadosPara(peticion),
      returnHeaders: true,
    });
    // Renueva la cookie cuando toca, o la borra si la sesión ya no existe.
    copiarCookies(headers, respuesta);
    if (!response) return null;
    const usuario = response.user as unknown as UsuarioAutenticado;
    return {
      sesionId: response.session.id,
      usuarioId: usuario.id,
      nombreUsuario: usuario.name,
      correo: usuario.email,
      rol: usuario.rol,
      estado: estadoVisible(usuario),
      dosPasos: usuario.twoFactorEnabled,
      desde: new Date(response.session.createdAt),
      fechaNacimiento: usuario.fechaNacimiento,
      mostrarExplicito: usuario.mostrarExplicito,
    };
  }
}
