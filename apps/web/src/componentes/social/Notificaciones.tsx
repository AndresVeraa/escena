'use client';

import Link from 'next/link';
import {
  paginaNotificacionesSchema,
  type Notificacion,
  type PaginaNotificaciones,
} from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { Boton, IconoCheck, unirClases } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { usePaginas } from '@/lib/usePaginas';
import { HaceCuanto } from './HaceCuanto';
import { VerMas } from './VerMas';

const QUE_HIZO: Record<Notificacion['tipo'], string> = {
  publicacion: 'publicó algo nuevo',
  lanzamiento: 'sacó música nueva',
  fecha: 'anunció una fecha',
  respuesta: 'respondió tu comentario',
  comentario: 'comentó tu publicación',
  credito: 'te dio crédito en una canción',
  'credito-confirmado': 'confirmó el crédito que le diste',
  'solicitud-fecha': 'quiere contratarte para una fecha',
  'creador-verificado': 'verificó tu perfil de creador',
};

export function Notificaciones({ inicial }: { inicial: PaginaNotificaciones }) {
  const { sinLeer, fijarSinLeer, avisar } = useSesion();
  const lista = usePaginas<Notificacion>(
    inicial,
    '/notificaciones',
    paginaNotificacionesSchema,
  );

  function abrir(n: Notificacion) {
    if (n.leida) return;
    lista.cambiar((todas) =>
      todas.map((x) => (x.id === n.id ? { ...x, leida: true } : x)),
    );
    fijarSinLeer(Math.max(0, sinLeer - 1));
    void llamarApi('POST', `/notificaciones/${n.id}/leida`);
  }

  async function marcarTodas() {
    const r = await llamarApi('POST', '/notificaciones/leidas');
    if (!r.ok) return avisar(r.mensaje);
    lista.cambiar((todas) => todas.map((n) => ({ ...n, leida: true })));
    fijarSinLeer(0);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h2 md:text-h1">Notificaciones</h1>
        {sinLeer > 0 && (
          <Boton variante="suave" icono={<IconoCheck />} onClick={marcarTodas}>
            Marcar todas como leídas
          </Boton>
        )}
      </div>
      {lista.elementos.length === 0 ? (
        <Vacio titulo="No tienes notificaciones.">
          <p className="text-texto-secundario">
            Te avisaremos cuando los artistas que sigues publiquen, saquen
            música o anuncien una fecha, y cuando respondan tus comentarios.
          </p>
        </Vacio>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {lista.elementos.map((n) => (
            <li key={n.id}>
              <Link
                href={n.ruta}
                onClick={() => abrir(n)}
                className="flex min-h-16 items-start gap-3 rounded-md px-2 py-3 transition-colors duration-200 hover:bg-texto/6"
              >
                <span
                  aria-hidden="true"
                  className={unirClases(
                    'mt-2 size-2.5 shrink-0 rounded-full',
                    !n.leida && 'bg-reaccion',
                  )}
                />
                <span className="min-w-0 flex-1">
                  {!n.leida && <span className="sr-only">Sin leer. </span>}
                  <span className={n.leida ? 'text-texto-secundario' : ''}>
                    <strong className="font-semibold text-texto">
                      {n.tipo === 'creador-verificado' ? 'Escena' : n.quien}
                    </strong>{' '}
                    {QUE_HIZO[n.tipo]}
                    {n.detalle && (
                      <span className="break-words">: {n.detalle}</span>
                    )}
                  </span>
                  <span className="block">
                    <HaceCuanto fecha={n.fecha} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <VerMas {...lista} />
    </div>
  );
}
