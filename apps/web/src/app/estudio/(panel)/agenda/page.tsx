import type { Metadata } from 'next';
import { agendaSchema } from '@escena/tipos';
import { Agenda } from '@/componentes/estudio/Agenda';
import { deColombia } from '@/lib/fechas';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Agenda' };

export default async function PaginaAgenda() {
  const agenda = await pedirApi('/estudio/agenda', agendaSchema);
  if (!agenda) throw new Error('La agenda no respondió');
  return (
    <Agenda inicial={agenda} hoy={deColombia(new Date().toISOString()).dia} />
  );
}
