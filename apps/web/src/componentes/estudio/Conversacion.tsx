'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  conIdSchema,
  conversacionSchema,
  MENSAJE_MAXIMO,
  type Conversacion as DatosConversacion,
  type ConversacionCon,
  type CreadorEncontrado,
  type Mensaje,
} from '@escena/tipos';
import { Volver } from '@/componentes/navegacion/Marco';
import { Reportar } from '@/componentes/social/Reportar';
import {
  AreaTexto,
  Avatar,
  Boton,
  CLASE_BOTON_ICONO,
  Dialogo,
  IconoBandera,
  IconoBasura,
  IconoBloquear,
  IconoCheck,
  IconoEnviar,
  IconoExterno,
  IconoPersona,
  IconoPuntos,
  OpcionMenu,
} from '@/componentes/ui';
import { alEnviar } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { partirEnlaces } from '@/lib/enlaces';
import { deColombia, fechaLarga, hora } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';

const CADA = 5000;

/** Una conversación. Se pone al día cada 5 segundos mientras la página está a la vista. */
export function Conversacion({ inicial }: { inicial: DatosConversacion }) {
  const router = useRouter();
  const { avisar } = useSesion();
  const [c, setC] = useState(inicial);
  const [cargando, setCargando] = useState(false);
  const [dialogo, setDialogo] = useState<
    'menu' | 'bloquear' | 'reportar' | null
  >(null);
  const [ocupado, setOcupado] = useState(false);
  const [afuera, setAfuera] = useState<string | null>(null);
  const final = useRef<HTMLDivElement>(null);
  const ruta = `/estudio/mensajes/${c.id}`;
  const ultimo = c.mensajes.at(-1)?.id;

  const actualizar = useCallback(async () => {
    const r = await llamarApi('GET', `/estudio/mensajes/${inicial.id}`, {
      esquema: conversacionSchema,
    });
    if (!r.ok) return;
    setC((antes) => {
      // Lo más viejo que ya se había traído se conserva.
      const nuevos = new Set(r.datos.mensajes.map((m) => m.id));
      const viejos = antes.mensajes.filter((m) => !nuevos.has(m.id));
      return {
        ...r.datos,
        mensajes: [...viejos, ...r.datos.mensajes],
        antes: viejos.length > 0 ? antes.antes : r.datos.antes,
      };
    });
  }, [inicial.id]);

  useEffect(() => {
    const cada = setInterval(() => {
      if (!document.hidden) void actualizar();
    }, CADA);
    return () => clearInterval(cada);
  }, [actualizar]);
  // Al llegar un mensaje nuevo se baja hasta él.
  useEffect(() => {
    final.current?.scrollIntoView({ block: 'end' });
  }, [ultimo]);

  async function anteriores() {
    if (!c.antes || cargando) return;
    setCargando(true);
    const r = await llamarApi('GET', `${ruta}?antes=${c.antes}`, {
      esquema: conversacionSchema,
    });
    setCargando(false);
    if (!r.ok) return avisar(r.mensaje);
    setC((x) => ({
      ...x,
      mensajes: [...r.datos.mensajes, ...x.mensajes],
      antes: r.datos.antes,
    }));
  }
  async function decidir(acepta: boolean) {
    if (ocupado) return;
    setOcupado(true);
    const r = await llamarApi('POST', `${ruta}/respuesta`, {
      cuerpo: { acepta },
    });
    setOcupado(false);
    if (!r.ok) return avisar(r.mensaje);
    if (acepta) return setC({ ...c, estado: 'abierta' });
    avisar('Solicitud eliminada');
    router.replace('/estudio/mensajes/solicitudes');
    router.refresh();
  }
  async function bloquear() {
    const r = await llamarApi('POST', `/estudio/mensajes/bloqueos/${c.con.id}`);
    if (!r.ok) return avisar(r.mensaje);
    avisar(`Bloqueaste a ${c.con.nombre}`);
    router.replace('/estudio/mensajes');
    router.refresh();
  }

  return (
    <main
      id="contenido"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 pt-3 pb-6 outline-none md:px-6"
    >
      <Encabezado con={c.con}>
        <button
          type="button"
          aria-label="Opciones de la conversación"
          aria-haspopup="dialog"
          onClick={() => setDialogo('menu')}
          className={CLASE_BOTON_ICONO}
        >
          <IconoPuntos />
        </button>
      </Encabezado>
      {c.antes && (
        <Boton
          variante="suave"
          className="self-center"
          onClick={() => void anteriores()}
        >
          {cargando ? 'Cargando…' : 'Ver mensajes anteriores'}
        </Boton>
      )}
      <ol
        role="log"
        aria-label={`Mensajes con ${c.con.nombre}`}
        className="flex flex-1 flex-col justify-end gap-2"
      >
        {c.mensajes.map((m, i) => (
          <Globo
            key={m.id}
            m={m}
            nombre={c.con.nombre}
            conDia={
              i === 0 ||
              deColombia(m.fecha).dia !==
                deColombia(c.mensajes[i - 1]!.fecha).dia
            }
            alSalir={setAfuera}
          />
        ))}
      </ol>
      <div className="barra-escribir vidrio sticky -mx-4 bg-fondo/85 px-4 py-3">
        {c.estado === 'abierta' ? (
          <Escribir
            nombre={c.con.nombre}
            enviar={async (texto) => {
              const r = await llamarApi('POST', ruta, { cuerpo: { texto } });
              if (!r.ok) return r.mensaje;
              await actualizar();
              return null;
            }}
          />
        ) : c.estado === 'enviada' ? (
          <p className="text-texto-secundario">
            Le llegó como solicitud. Podrás escribirle más cuando la acepte.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p>
              <strong>{c.con.nombre}</strong> quiere escribirte. No sabrá que
              leíste su mensaje hasta que aceptes.
            </p>
            <div className="flex flex-wrap gap-3">
              <Boton
                icono={<IconoCheck />}
                className="h-12"
                aria-disabled={ocupado}
                onClick={() => void decidir(true)}
              >
                Aceptar
              </Boton>
              <Boton
                variante="suave"
                icono={<IconoBasura />}
                aria-disabled={ocupado}
                onClick={() => void decidir(false)}
              >
                Eliminar
              </Boton>
              <Boton
                variante="suave"
                icono={<IconoBloquear />}
                onClick={() => setDialogo('bloquear')}
              >
                Bloquear
              </Boton>
            </div>
          </div>
        )}
      </div>
      <div ref={final} className="scroll-mb-40" />

      {dialogo === 'menu' && (
        <Dialogo titulo={c.con.nombre} alCerrar={() => setDialogo(null)}>
          <ul>
            <OpcionMenu
              icono={<IconoPersona />}
              href={`/estudio/creadores/${c.con.slug}`}
              onClick={() => setDialogo(null)}
            >
              Ver su perfil
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoBloquear />}
              onClick={() => setDialogo('bloquear')}
            >
              Bloquear
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoBandera />}
              onClick={() => setDialogo('reportar')}
            >
              Reportar
            </OpcionMenu>
          </ul>
        </Dialogo>
      )}
      {dialogo === 'bloquear' && (
        <Dialogo
          titulo={`¿Bloquear a ${c.con.nombre}?`}
          alCerrar={() => setDialogo(null)}
        >
          <div className="flex flex-col gap-4">
            <p>
              No podrá escribirte y no se lo diremos. Puedes desbloquearlo en
              Mensajes, en Opciones.
            </p>
            <Boton
              variante="secundario"
              icono={<IconoBloquear />}
              onClick={() => void bloquear()}
            >
              Bloquear
            </Boton>
            <Boton variante="suave" onClick={() => setDialogo(null)}>
              Cancelar
            </Boton>
          </div>
        </Dialogo>
      )}
      {dialogo === 'reportar' && (
        <Reportar
          objeto={{ tipo: 'conversacion', id: c.id }}
          alCerrar={() => setDialogo(null)}
        />
      )}
      {afuera && (
        <Dialogo
          titulo="Vas a salir de Escena"
          alCerrar={() => setAfuera(null)}
        >
          <div className="flex flex-col gap-4">
            <p>
              Este enlace lleva a <strong>{new URL(afuera).hostname}</strong>.
              No escribas tu contraseña de Escena en otra página.
            </p>
            <p className="break-all text-texto-secundario">{afuera}</p>
            <a
              href={afuera}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={() => setAfuera(null)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md border-[1.5px] border-borde bg-superficie px-5 font-semibold hover:bg-texto/12"
            >
              Abrir el enlace <IconoExterno />
            </a>
            <Boton variante="suave" onClick={() => setAfuera(null)}>
              Quedarme aquí
            </Boton>
          </div>
        </Dialogo>
      )}
    </main>
  );
}

function Encabezado({
  con,
  children,
}: {
  con: CreadorEncontrado;
  children?: React.ReactNode;
}) {
  return (
    <div className="sticky top-16 z-10 -mx-4 flex items-center gap-3 border-b border-borde bg-fondo px-4 py-2 xl:top-0">
      <Volver href="/estudio/mensajes" />
      <Avatar
        nombre={con.nombre}
        colores={con.colores}
        fotoUrl={con.fotoUrl}
        tamano="sm"
      />
      <h1 className="min-w-0 flex-1 truncate font-sans text-cuerpo font-semibold tracking-normal">
        <Link
          href={`/estudio/creadores/${con.slug}`}
          className="inline-flex min-h-11 items-center hover:underline"
        >
          {con.nombre}
        </Link>
      </h1>
      {children}
    </div>
  );
}

function Globo({
  m,
  nombre,
  conDia,
  alSalir,
}: {
  m: Mensaje;
  nombre: string;
  conDia: boolean;
  alSalir: (url: string) => void;
}) {
  return (
    <>
      {conDia && (
        <li className="py-3 text-center text-texto-secundario first-letter:uppercase">
          {fechaLarga(m.fecha)}
        </li>
      )}
      <li className={`flex ${m.mio ? 'justify-end' : 'justify-start'}`}>
        <div
          className={`max-w-[85%] rounded-lg px-4 py-2 md:max-w-[70%] ${m.mio ? 'rounded-br-sm bg-texto/20' : 'rounded-bl-sm bg-superficie'}`}
        >
          <span className="sr-only">{m.mio ? 'Tú: ' : `${nombre}: `}</span>
          <p className="break-words whitespace-pre-line">
            {partirEnlaces(m.texto).map((t, i) =>
              t.url ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => alSalir(t.url!)}
                  className="text-left font-semibold break-all underline underline-offset-4"
                >
                  {t.texto}
                </button>
              ) : (
                t.texto
              ),
            )}
          </p>
          <time
            dateTime={m.fecha}
            className="block text-right text-leyenda text-texto-secundario"
          >
            {hora(m.fecha)}
          </time>
        </div>
      </li>
    </>
  );
}

function Escribir({
  nombre,
  enviar,
  boton = 'Enviar',
  primero = false,
}: {
  nombre: string;
  /** Devuelve el error, o null si se envió. */
  enviar: (texto: string) => Promise<string | null>;
  boton?: string;
  /** El primer mensaje es una presentación: cuadro grande y botón debajo. */
  primero?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  async function mandar() {
    if (enviando || !texto.trim()) return;
    setEnviando(true);
    const e = await enviar(texto);
    setEnviando(false);
    setError(e ?? undefined);
    if (!e) setTexto('');
  }
  return (
    <form
      method="post"
      onSubmit={alEnviar(mandar)}
      className={
        primero ? 'flex flex-col items-start gap-4' : 'flex items-end gap-3'
      }
      onKeyDown={(e) => {
        // Enter envía en computador; con Mayús hace otra línea. En celular, el botón.
        if (
          e.key === 'Enter' &&
          !e.shiftKey &&
          !e.nativeEvent.isComposing &&
          window.matchMedia('(pointer: fine)').matches
        ) {
          e.preventDefault();
          void mandar();
        }
      }}
    >
      <AreaTexto
        etiqueta={`Mensaje para ${nombre}`}
        etiquetaOculta
        placeholder="Escribe un mensaje"
        rows={primero ? 5 : 2}
        value={texto}
        onChange={(e) => setTexto(e.target.value.slice(0, MENSAJE_MAXIMO))}
        error={error}
        className={primero ? 'w-full' : 'min-w-0 flex-1'}
      />
      <Boton
        type="submit"
        icono={<IconoEnviar />}
        className="h-12"
        aria-disabled={enviando || !texto.trim()}
      >
        {boton}
      </Boton>
    </form>
  );
}

/** El primer mensaje a alguien: directo si se siguen, o como solicitud. */
export function PrimerMensaje({ con, directo }: ConversacionCon) {
  const router = useRouter();
  return (
    <main
      id="contenido"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-3 pb-6 outline-none md:px-6"
    >
      <Encabezado con={con} />
      <p className="text-texto-secundario">
        {directo
          ? 'Se siguen mutuamente: tu mensaje le llega directo.'
          : `Todavía no se siguen mutuamente, así que ${con.nombre} lo recibirá como solicitud. Cuéntale quién eres y qué propones: podrás escribir más cuando acepte.`}
      </p>
      <Escribir
        nombre={con.nombre}
        primero
        boton={directo ? 'Enviar' : 'Enviar solicitud'}
        enviar={async (texto) => {
          const r = await llamarApi('POST', '/estudio/mensajes', {
            cuerpo: { artistaId: con.id, texto },
            esquema: conIdSchema,
          });
          if (!r.ok) return r.mensaje;
          router.replace(`/estudio/mensajes/${r.datos.id}`);
          router.refresh();
          return null;
        }}
      />
      <p className="text-texto-secundario">
        Solo texto y enlaces, sin archivos.
      </p>
    </main>
  );
}
