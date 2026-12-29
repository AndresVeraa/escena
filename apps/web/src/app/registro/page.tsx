import type { Metadata } from 'next';
import { FormularioRegistro } from '@/componentes/cuentas/FormularioRegistro';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { EnlaceBoton, Titulo } from '@/componentes/cuentas/partes';
import { leerRegistro } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Crear cuenta' };

export default async function Registro() {
  const { registro, menores } = await leerRegistro();
  return (
    <MarcoCuenta volver="/">
      {registro === 'cerrado' ? (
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
      ) : (
        <FormularioRegistro
          conCodigo={registro === 'con-codigo'}
          menores={menores}
        />
      )}
    </MarcoCuenta>
  );
}
