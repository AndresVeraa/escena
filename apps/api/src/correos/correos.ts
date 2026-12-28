/** Un correo de Escena: texto sencillo y, si hace falta, un botón. */
export type Correo = {
  para: string;
  asunto: string;
  parrafos: string[];
  boton?: { texto: string; url: string };
  /** A quién le llega la respuesta, si no es a Escena. */
  responderA?: string;
};

/** En desarrollo guarda en la bandeja; en producción pasa por la cola y lo envía Resend. */
export interface EnviadorCorreos {
  enviar(correo: Correo): Promise<void>;
}

/** El servicio dijo que ese correo nunca va a salir: no sirve reintentar. */
export class CorreoRechazado extends Error {}

export const CORREOS = Symbol('CORREOS');
