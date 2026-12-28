import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { conversacionConSchema } from '@escena/tipos';
import { PrimerMensaje } from '@/componentes/estudio/Conversacion';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Mensaje nuevo' };

export default async function PaginaMensajeCon({
  params,
}: PageProps<'/estudio/mensajes/escribir/[artista]'>) {
  const { artista } = await params;
  const datos = await pedirApi(
    `/estudio/mensajes/con/${encodeURIComponent(artista)}`,
    conversacionConSchema,
  );
  if (!datos) notFound();
  if (datos.id) redirect(`/estudio/mensajes/${datos.id}`);
  return <PrimerMensaje {...datos} />;
}
