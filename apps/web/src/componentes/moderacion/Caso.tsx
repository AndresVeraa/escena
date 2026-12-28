'use client';

import Link from 'next/link';
import { NOMBRES_MOTIVO, type DetalleCaso } from '@escena/tipos';
import { MuestraAudio } from '@/componentes/estudio/MuestraAudio';
import { Nota, Panel } from '@/componentes/estudio/partes';
import { IconoExterno } from '@/componentes/ui';
import { fechaCorta, haceCuanto } from '@/lib/fechas';
import { Decidir } from './Decidir';
import { ImagenProtegida } from './ImagenProtegida';
import { ListaAcciones, Medida } from './partes';

const ROLES: Record<string, string> = {
  fan: 'Oyente',
  artista: 'Creador',
  moderador: 'Moderación',
  administrador: 'Administración',
};

export function Caso({ caso: c }: { caso: DetalleCaso }) {
  const estados = [
    c.contenido.borrado && 'Ya lo borraron: esta es la copia.',
    c.contenido.oculto &&
      (c.estado === 'abierto'
        ? 'Está oculto mientras se revisa.'
        : 'Está oculto.'),
    c.contenido.explicito && 'Está marcado como explícito.',
  ].filter(Boolean);
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Panel titulo="Lo reportado">
        {c.archivosReservados > 0 || (c.urgente && c.impedimento) ? (
          <Nota>
            <p>
              Solo administración puede ver este contenido. Ya recibió el aviso.
            </p>
          </Nota>
        ) : null}
        {c.contenido.titulo && (
          <p className="font-semibold break-words">{c.contenido.titulo}</p>
        )}
        {c.contenido.texto && (
          <p className="rounded-md bg-campo p-4 break-words whitespace-pre-wrap">
            {c.contenido.texto}
          </p>
        )}
        {c.archivos.map((a, i) =>
          a.clase === 'imagen' ? (
            <ImagenProtegida key={a.url} url={a.url} numero={i + 1} />
          ) : (
            <div
              key={a.url}
              className="rounded-md border border-borde bg-campo p-4"
            >
              <MuestraAudio
                url={a.url}
                nombre="el audio reportado"
                duracion={0}
              />
              <p className="text-texto-secundario">
                Al escucharlo queda anotado. No se puede descargar.
              </p>
            </div>
          ),
        )}
        {estados.length > 0 && (
          <p className="text-texto-secundario">{estados.join(' ')}</p>
        )}
        {c.contenido.ruta && (
          <Link
            href={c.contenido.ruta}
            target="_blank"
            className="inline-flex min-h-11 items-center gap-2 self-start font-semibold underline underline-offset-4"
          >
            Verlo en Escena
            <IconoExterno />
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </Link>
        )}
      </Panel>

      <Panel titulo={c.reportes === 1 ? '1 reporte' : `${c.reportes} reportes`}>
        <ul className="divide-y divide-borde">
          {c.detalles.map((d, i) => (
            <li key={i} className="flex flex-col gap-2 py-3 first:pt-0">
              <p>
                <strong className="font-semibold">
                  {NOMBRES_MOTIVO[d.motivo]}
                </strong>{' '}
                <span className="text-texto-secundario">
                  · {haceCuanto(d.fecha)}
                </span>
              </p>
              {d.detalle && <p className="break-words">{d.detalle}</p>}
              {d.copia && (
                <ul
                  aria-label="Copia de lo reportado"
                  className="flex flex-col gap-2 rounded-md bg-campo p-4"
                >
                  {d.copia.map((m, j) => (
                    <li key={j} className="break-words">
                      {m.de && (
                        <strong className="font-semibold">{m.de}: </strong>
                      )}
                      <span className="whitespace-pre-wrap">{m.texto}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <p className="text-texto-secundario">
          Quién reportó no se muestra, para proteger a esa persona.
        </p>
      </Panel>

      {c.medida && (
        <Panel titulo="Lo que se decidió">
          <Medida medida={c.medida} />
        </Panel>
      )}
      <Decidir caso={c} />

      <Panel titulo="La cuenta">
        {c.cuenta ? (
          <>
            <p>
              <strong className="font-semibold">
                @{c.cuenta.nombreUsuario}
              </strong>{' '}
              <span className="text-texto-secundario">
                · {ROLES[c.cuenta.rol]} · Desde el {fechaCorta(c.cuenta.creada)}
                {c.cuenta.esMenor && ' · Menor de edad'}
                {c.cuenta.suspendida && ' · Suspendida'}
              </span>
            </p>
            {c.cuenta.medidas.length === 0 ? (
              <p className="text-texto-secundario">
                Nunca ha recibido una medida.
              </p>
            ) : (
              <ul className="divide-y divide-borde">
                {c.cuenta.medidas.map((m) => (
                  <li key={m.id} className="py-3">
                    <Medida medida={m} />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="text-texto-secundario">
            No tiene cuenta (es un artista de ejemplo) o ya la eliminó.
          </p>
        )}
      </Panel>

      {c.acciones.length > 0 && (
        <Panel titulo="Historial del caso">
          <ListaAcciones acciones={c.acciones} conCaso={false} />
        </Panel>
      )}
    </div>
  );
}
