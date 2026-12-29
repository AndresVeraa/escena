import { z } from 'zod';

const limpiar = (t: string) =>
  t
    // Controles y marcas que cambian la dirección del texto (sirven para engañar).
    .replace(
      // eslint-disable-next-line no-control-regex
      /[\u0000-\u0009\u000B-\u001F\u007F\u200B\u202A-\u202E\u2066-\u2069]/g,
      ' ',
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Texto escrito por una persona: sin espacios sobrantes ni caracteres invisibles. */
export const textoLibre = (maximo: number) =>
  z
    .string()
    .transform(limpiar)
    .pipe(
      z
        .string()
        .min(1, 'Completa este campo.')
        .max(maximo, `Usa máximo ${maximo} caracteres.`),
    );

/** Igual, pero se puede dejar vacío. */
export const textoOpcional = (maximo: number) =>
  z
    .string()
    .transform(limpiar)
    .pipe(z.string().max(maximo, `Usa máximo ${maximo} caracteres.`));

/** Código de fundador: lo escribe una persona, así que se aceptan minúsculas y espacios. */
export const codigoFundadorTextoSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{8,30}$/, 'Revisa el código: lleva letras y números.');

/** Una sola línea: títulos y nombres. */
export const lineaLibre = (maximo: number) =>
  z
    .string()
    .transform((t) => limpiar(t.replace(/\s+/g, ' ')))
    .pipe(
      z
        .string()
        .min(1, 'Completa este campo.')
        .max(maximo, `Usa máximo ${maximo} caracteres.`),
    );
