/** Un correo de Escena: texto sencillo y, si hace falta, un botón. */
export type Correo = {
  para: string;
  asunto: string;
  parrafos: string[];
  boton?: { texto: string; url: string };
};

/** En desarrollo guarda en la bandeja; en producción lo hace Resend. */
export interface EnviadorCorreos {
  enviar(correo: Correo): Promise<void>;
}
export const CORREOS = Symbol('CORREOS');
