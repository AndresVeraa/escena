import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { conversacionSchema } from '@escena/tipos';
import { Conversacion } from '@/componentes/estudio/Conversacion';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Conversación' };

export default async function PaginaConversacion({
  params,
}: PageProps<'/estudio/mensajes/[id]'>) {
  const { id } = await params;
  const c = await pedirApi(
    `/estudio/mensajes/${encodeURIComponent(id)}`,
    conversacionSchema,
  );
  if (!c) notFound();
  return <Conversacion key={c.id} inicial={c} />;
}
