import { z } from 'zod';
import { textoLibre } from './texto.js';

/** "Contar una falla", en la versión de prueba. */
export const nuevaFallaSchema = z.strictObject({
  texto: textoLibre(1000),
  /** Dónde estaba: solo la ruta, sin "?" ni "#", que pueden traer datos o enlaces privados. */
  pagina: z
    .string()
    .max(200)
    .regex(/^\/[^?#\s]*$/),
  pantalla: z.string().regex(/^\d{1,5}×\d{1,5}$/),
});
export type NuevaFalla = z.infer<typeof nuevaFallaSchema>;

export const fallaSchema = z.object({
  id: z.uuid(),
  texto: z.string(),
  pagina: z.string(),
  equipo: z.string(),
  usuario: z.string(),
  creada: z.iso.datetime(),
  resueltaEn: z.iso.datetime().nullable(),
});
export type Falla = z.infer<typeof fallaSchema>;
export const listaFallasSchema = z.array(fallaSchema);
