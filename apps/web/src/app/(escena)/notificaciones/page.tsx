import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { paginaNotificacionesSchema } from '@escena/tipos';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';
import { Notificaciones } from '@/componentes/social/Notificaciones';
import { leerSesion, pedirApi } from '@/lib/servidor';

export const metadata: Metadata = {
  title: 'Notificaciones',
  robots: { index: false, follow: false },
};

export default async function PaginaNotificaciones() {
  const { cuenta } = await leerSesion();
  if (!cuenta) redirect('/entrar?volver=/notificaciones');
  if (!cuenta.activa) redirect('/cuenta-pendiente');
  const inicial = await pedirApi('/notificaciones', paginaNotificacionesSchema);
  return (
    <>
      <BarraSuperior volver="/" titulo="Notificaciones" />
      <Pagina ancho="lectura">
        <Notificaciones
          inicial={inicial ?? { elementos: [], siguiente: null }}
        />
      </Pagina>
    </>
  );
}
