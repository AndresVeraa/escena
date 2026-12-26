import type { Metadata } from 'next';
import { z } from 'zod';
import { FormularioRegistro } from '@/componentes/cuentas/FormularioRegistro';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { EnlaceBoton, Titulo } from '@/componentes/cuentas/partes';
import { API_URL } from '@/config/servidor';

export const metadata: Metadata = { title: 'Crear cuenta' };

/** El registro nace cerrado en producción: el arranque es con invitación. */
async function registroAbierto(): Promise<boolean> {
  const r = await fetch(`${API_URL}/cuentas/registro`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`La API respondió ${r.status}`);
  return z.object({ abierto: z.boolean() }).parse(await r.json()).abierto;
}

export default async function Registro() {
  return (
    <MarcoCuenta volver="/">
      {(await registroAbierto()) ? (
        <FormularioRegistro />
      ) : (
        <>
          <Titulo
            detalle={
              <p>
                Por ahora solo entran los artistas fundadores. Déjanos tu correo
                y te avisamos cuando abramos.
              </p>
            }
          >
            Todavía no abrimos el registro
          </Titulo>
          <EnlaceBoton href="/muy-pronto">Avísame cuando abra</EnlaceBoton>
        </>
      )}
    </MarcoCuenta>
  );
}
