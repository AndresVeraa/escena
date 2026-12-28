import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { lanzamientoEstudioSchema } from '@escena/tipos';
import { EditorLanzamiento } from '@/componentes/estudio/EditorLanzamiento';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Lanzamiento' };

export default async function PaginaLanzamiento({
  params,
}: PageProps<'/estudio/musica/[id]'>) {
  const { id } = await params;
  const l = await pedirApi(
    `/estudio/lanzamientos/${encodeURIComponent(id)}`,
    lanzamientoEstudioSchema,
  );
  if (!l) notFound();
  return <EditorLanzamiento key={l.id} inicial={l} />;
}
