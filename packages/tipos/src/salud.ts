import { z } from 'zod';

/** Respuesta de GET /salud: sirve para saber si la API está en pie. */
export const respuestaSaludSchema = z.object({
  estado: z.literal('ok'),
});

export type RespuestaSalud = z.infer<typeof respuestaSaludSchema>;
