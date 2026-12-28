import { randomUUID } from 'node:crypto';
import { setTimeout as esperar } from 'node:timers/promises';
import {
  CorreoRechazado,
  type Correo,
  type EnviadorCorreos,
} from './correos.js';

const DIRECCION = 'https://api.resend.com/emails';
const INTENTOS = 3;

const escapar = (texto: string) =>
  texto.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

/** El correo en HTML sencillo. Todo lo que venga de una persona va escapado. */
export function aHtml({ asunto, parrafos, boton }: Correo): string {
  const p = (t: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${t}</p>`;
  return [
    '<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#ffffff;color:#121212;font-family:Arial,sans-serif">',
    '<div style="max-width:520px;margin:0 auto">',
    `<h1 style="font-size:22px;margin:0 0 16px">${escapar(asunto)}</h1>`,
    ...parrafos.map((t) => p(escapar(t))),
    boton
      ? p(
          `<a href="${escapar(boton.url)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#F2B705;color:#121212;font-weight:bold;text-decoration:none">${escapar(boton.texto)}</a>`,
        )
      : '',
    '</div></body></html>',
  ].join('');
}

export const aTexto = ({ parrafos, boton }: Correo): string =>
  [...parrafos, ...(boton ? [`${boton.texto}: ${boton.url}`] : [])].join(
    '\n\n',
  );

/** Envía los correos de verdad (producción). */
export class CorreosResend implements EnviadorCorreos {
  constructor(
    private readonly clave: string,
    private readonly remitente: string,
    private readonly pedir: typeof fetch = fetch,
    private readonly pausaMs = 500,
  ) {}

  /** La clave es la misma en cada reintento: Resend no lo envía dos veces. */
  async enviar(
    correo: Correo,
    idempotencia: string = randomUUID(),
  ): Promise<void> {
    let estado = 0;
    for (let intento = 1; intento <= INTENTOS; intento++) {
      try {
        const r = await this.pedir(DIRECCION, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.clave}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencia,
          },
          body: JSON.stringify({
            from: this.remitente,
            to: [correo.para],
            subject: correo.asunto,
            html: aHtml(correo),
            text: aTexto(correo),
            reply_to: correo.responderA,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (r.ok) return;
        estado = r.status;
        // Un dato mal puesto no se arregla repitiendo; un límite o una caída, sí.
        if (estado < 500 && estado !== 429) break;
      } catch {
        estado = 0; // Sin conexión o tardó demasiado.
      }
      if (intento < INTENTOS) await esperar(this.pausaMs * intento);
    }
    // Sin el destinatario ni el contenido: este error llega a los registros.
    const mensaje = `Resend no aceptó el correo (estado ${estado}).`;
    // Dirección o contenido no válidos. Una clave mala (401, 403) sí se puede corregir.
    throw estado === 400 || estado === 422
      ? new CorreoRechazado(mensaje)
      : new Error(mensaje);
  }
}
