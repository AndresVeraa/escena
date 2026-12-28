'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  bandejaSchema,
  type Bandeja as DatosBandeja,
  type ResumenConversacion,
} from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { HaceCuanto } from '@/componentes/social/HaceCuanto';
import {
  Avatar,
  Boton,
  CLASE_ENLACE_PRINCIPAL,
  Dialogo,
  IconoAjustes,
  IconoMensaje,
  Interruptor,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { CLASE_PESTANA, PaginaEstudio } from './partes';

export const CADA_BANDEJA = 15_000;

/** Mensajes entre creadores. Las solicitudes van aparte, para que nadie llegue de golpe. */
export function Bandeja({
  inicial,
  vista,
}: {
  inicial: DatosBandeja;
  vista: 'mensajes' | 'solicitudes';
}) {
  const [b, setB] = useState(inicial);
  const [ajustes, setAjustes] = useState(false);
  useEffect(() => {
    const cada = setInterval(() => {
      if (document.hidden) return;
      void llamarApi('GET', '/estudio/mensajes', {
        esquema: bandejaSchema,
      }).then((r) => r.ok && setB(r.datos));
    }, CADA_BANDEJA);
    return () => clearInterval(cada);
  }, []);
  const lista = vista === 'mensajes' ? b.mensajes : b.solicitudes;

  return (
    <PaginaEstudio
      titulo="Mensajes"
      ancho="lectura"
      acciones={
        <>
          <Boton
            variante="suave"
            icono={<IconoAjustes />}
            onClick={() => setAjustes(true)}
          >
            Opciones
          </Boton>
          <Link
            href="/estudio/mensajes/nuevo"
            className={CLASE_ENLACE_PRINCIPAL}
          >
            <IconoMensaje />
            Escribir
          </Link>
        </>
      }
    >
      <nav aria-label="Mensajes" className="flex gap-6 border-b border-borde">
        <Link
          href="/estudio/mensajes"
          aria-current={vista === 'mensajes' ? 'page' : undefined}
          className={CLASE_PESTANA}
        >
          Mensajes
        </Link>
        <Link
          href="/estudio/mensajes/solicitudes"
          aria-current={vista === 'solicitudes' ? 'page' : undefined}
          className={CLASE_PESTANA}
        >
          Solicitudes
          {b.solicitudes.length > 0 && ` (${b.solicitudes.length})`}
        </Link>
      </nav>
      {lista.length === 0 ? (
        vista === 'mensajes' ? (
          <Vacio titulo="Todavía no tienes mensajes.">
            <p className="text-texto-secundario">
              Aquí hablas con otros artistas, productores y DJs. Los oyentes no
              pueden escribirte.
            </p>
          </Vacio>
        ) : (
          <Vacio titulo="No tienes solicitudes.">
            <p className="text-texto-secundario">
              Cuando te escriba un creador que no sigues, su primer mensaje
              espera aquí hasta que decidas.
            </p>
          </Vacio>
        )
      ) : (
        <ul className="divide-y divide-borde rounded-lg border border-borde bg-superficie">
          {lista.map((c) => (
            <li key={c.id}>
              <Fila c={c} />
            </li>
          ))}
        </ul>
      )}
      {ajustes && (
        <Opciones b={b} alCambiar={setB} alCerrar={() => setAjustes(false)} />
      )}
    </PaginaEstudio>
  );
}

function Fila({ c }: { c: ResumenConversacion }) {
  return (
    <Link
      href={`/estudio/mensajes/${c.id}`}
      className="flex min-h-20 items-center gap-3 p-4 transition-colors duration-200 hover:bg-texto/6"
    >
      <Avatar
        nombre={c.con.nombre}
        colores={c.con.colores}
        fotoUrl={c.con.fotoUrl}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate font-semibold">
            {c.sinLeer && <span className="sr-only">Sin leer. </span>}
            {c.con.nombre}
          </span>
          <HaceCuanto fecha={c.ultimo.fecha} />
        </span>
        <span
          className={`block truncate ${c.sinLeer ? 'font-semibold' : 'text-texto-secundario'}`}
        >
          {c.estado === 'enviada' && 'Solicitud enviada · '}
          {c.ultimo.mio && 'Tú: '}
          {c.ultimo.texto}
        </span>
      </span>
      {c.sinLeer && (
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full bg-reaccion"
        />
      )}
    </Link>
  );
}

function Opciones({
  b,
  alCambiar,
  alCerrar,
}: {
  b: DatosBandeja;
  alCambiar: (b: DatosBandeja) => void;
  alCerrar: () => void;
}) {
  const { avisar } = useSesion();
  async function recibir(recibirSolicitudes: boolean) {
    alCambiar({ ...b, recibirSolicitudes });
    const r = await llamarApi('PATCH', '/estudio/mensajes/ajustes', {
      cuerpo: { recibirSolicitudes },
    });
    if (!r.ok) {
      alCambiar(b);
      avisar(r.mensaje);
    }
  }
  async function desbloquear(id: string) {
    const r = await llamarApi('DELETE', `/estudio/mensajes/bloqueos/${id}`);
    if (!r.ok) return avisar(r.mensaje);
    alCambiar({ ...b, bloqueados: b.bloqueados.filter((x) => x.id !== id) });
  }
  return (
    <Dialogo titulo="Opciones de mensajes" alCerrar={alCerrar}>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p id="recibir-solicitudes" className="font-semibold">
              Recibir solicitudes
            </p>
            <p id="recibir-ayuda" className="text-texto-secundario">
              Si lo apagas, solo te escriben los creadores que se siguen
              contigo.
            </p>
          </div>
          <Interruptor
            activo={b.recibirSolicitudes}
            alCambiar={(v) => void recibir(v)}
            etiquetadoPor="recibir-solicitudes"
            descritoPor="recibir-ayuda"
          />
        </div>
        <div>
          <h3 className="font-sans text-cuerpo font-semibold tracking-normal">
            Bloqueados
          </h3>
          {b.bloqueados.length === 0 ? (
            <p className="text-texto-secundario">No has bloqueado a nadie.</p>
          ) : (
            <ul>
              {b.bloqueados.map((c) => (
                <li
                  key={c.id}
                  className="flex min-h-14 items-center justify-between gap-3"
                >
                  <span className="truncate">{c.nombre}</span>
                  <Boton
                    variante="suave"
                    aria-label={`Desbloquear a ${c.nombre}`}
                    onClick={() => void desbloquear(c.id)}
                  >
                    Desbloquear
                  </Boton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialogo>
  );
}
