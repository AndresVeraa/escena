import type { Metadata } from 'next';
import { bandejaSchema } from '@escena/tipos';
import { Bandeja } from '@/componentes/estudio/Bandeja';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Mensajes' };

export default async function PaginaMensajes() {
  const bandeja = await pedirApi('/estudio/mensajes', bandejaSchema);
  if (!bandeja) throw new Error('Los mensajes no respondieron');
  return <Bandeja inicial={bandeja} vista="mensajes" />;
}
