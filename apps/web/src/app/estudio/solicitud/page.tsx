import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { EnlaceBoton, Titulo } from '@/componentes/cuentas/partes';
import { SolicitudCreador } from '@/componentes/estudio/SolicitudCreador';
import { leerSesion, tieneInvitacion } from '@/lib/servidor';

export const metadata: Metadata = {
  title: 'Cuenta de creador',
  robots: { index: false, follow: false },
};

export default async function PaginaSolicitud() {
  const { cuenta, estudio } = await leerSesion();
  if (!cuenta) redirect('/entrar?volver=/estudio/solicitud');
  if (!cuenta.activa) redirect('/cuenta-pendiente');
  if (estudio) redirect('/estudio');
  return (
    <MarcoCuenta volver="/" ancho="amplio">
      {cuenta.esMenor ? (
        <>
          <Titulo
            detalle={
              <p>
                Por ahora, las cuentas de creador son para mayores de 18 años,
                porque publicar música tiene que ver con derechos de autor. Tu
                cuenta para escuchar sigue igual.
              </p>
            }
          >
            Todavía no puedes tener una cuenta de creador
          </Titulo>
          <EnlaceBoton href="/">Ir a escuchar</EnlaceBoton>
        </>
      ) : (
        <SolicitudCreador
          nombreUsuario={cuenta.nombreUsuario}
          invitado={await tieneInvitacion()}
        />
      )}
    </MarcoCuenta>
  );
}
