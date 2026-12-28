'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BuscarCreador } from './BuscarCreador';

export function ElegirDestinatario() {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  return (
    <BuscarCreador
      etiqueta="¿A quién le quieres escribir?"
      ayuda="Busca por nombre o por @. Solo aparecen creadores verificados."
      valor={texto}
      alEscribir={setTexto}
      alElegir={(c) => router.push(`/estudio/mensajes/escribir/${c.id}`)}
    />
  );
}
