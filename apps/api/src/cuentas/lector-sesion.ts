import { Inject, Injectable } from '@nestjs/common';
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
      estado: usuario.estado,
      dosPasos: usuario.dosPasos,
      fechaNacimiento: usuario.fechaNacimiento,
      mostrarExplicito: usuario.mostrarExplicito,
    };
  }
}
