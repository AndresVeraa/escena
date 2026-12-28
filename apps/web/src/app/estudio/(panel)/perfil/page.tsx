import type { Metadata } from 'next';
import { perfilEstudioSchema } from '@escena/tipos';
import { EditarPerfil } from '@/componentes/estudio/EditarPerfil';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Editar perfil' };

export default async function PaginaPerfil() {
  const perfil = await pedirApi('/estudio/perfil', perfilEstudioSchema);
  if (!perfil) throw new Error('El perfil no respondió');
  return <EditarPerfil inicial={perfil} />;
}
