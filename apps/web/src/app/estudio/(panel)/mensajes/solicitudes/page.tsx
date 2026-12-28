import type { Metadata } from 'next';
import { bandejaSchema } from '@escena/tipos';
import { Bandeja } from '@/componentes/estudio/Bandeja';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Solicitudes' };

export default async function PaginaSolicitudes() {
  const bandeja = await pedirApi('/estudio/mensajes', bandejaSchema);
  if (!bandeja) throw new Error('Los mensajes no respondieron');
  return <Bandeja inicial={bandeja} vista="solicitudes" />;
}
