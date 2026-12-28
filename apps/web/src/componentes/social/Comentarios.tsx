'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import {
  COMENTARIO_MAXIMO,
  comentarioSchema,
  nuevoComentarioSchema,
  paginaComentariosSchema,
  type Comentario,
  type ComentarioBase,
  type PaginaComentarios,
} from '@escena/tipos';
import {
  Avatar,
  Boton,
  CLASE_BOTON_ICONO,
  CLASE_ENLACE_SUAVE,
  Dialogo,
  IconoBandera,
  IconoBasura,
  IconoPuntos,
  OpcionMenu,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { usePaginas } from '@/lib/usePaginas';
import { HaceCuanto } from './HaceCuanto';
import { InsigniaArtista } from './Insignias';
import { Reportar } from './Reportar';
import { BotonReaccion } from './TarjetaPublicacion';
import { VerMas } from './VerMas';

const nuevoSchema = comentarioSchema.omit({ respuestas: true });

export function Comentarios({
  publicacionId,
  inicial,
  cantidad,
}: {
  publicacionId: string;
  inicial: PaginaComentarios;
  cantidad: number;
}) {
  const { cuenta } = useSesion();
  const lista = usePaginas<Comentario>(
    inicial,
    `/publicaciones/${publicacionId}/comentarios`,
    paginaComentariosSchema,
  );
  const [cambio, setCambio] = useState(0);
  const total = cantidad + cambio;

  function agregar(nuevo: ComentarioBase, raiz?: string) {
    setCambio((c) => c + 1);
    lista.cambiar((todos) =>
      raiz
        ? todos.map((c) =>
            c.id === raiz ? { ...c, respuestas: [...c.respuestas, nuevo] } : c,
          )
        : [{ ...nuevo, respuestas: [] }, ...todos],
    );
  }

  function quitar(id: string) {
    const raiz = lista.elementos.find((c) => c.id === id);
    setCambio((c) => c - 1 - (raiz?.respuestas.length ?? 0));
    lista.cambiar((todos) =>
      todos
        .filter((c) => c.id !== id)
        .map((c) => ({
          ...c,
          respuestas: c.respuestas.filter((r) => r.id !== id),
        })),
    );
  }

  return (
    <section
      id="comentarios"
      aria-labelledby="titulo-comentarios"
      className="flex scroll-mt-20 flex-col gap-5"
    >
      <h2 id="titulo-comentarios" className="text-h3">
        Comentarios ({total})
      </h2>
      {cuenta ? (
        <FormularioComentario
          publicacionId={publicacionId}
          alPublicar={(c) => agregar(c)}
        />
      ) : (
        <Link
          href={`/entrar?volver=/publicaciones/${publicacionId}`}
          className={`${CLASE_ENLACE_SUAVE} self-start`}
        >
          Entra para comentar
        </Link>
      )}
      {lista.elementos.length === 0 && (
        <p className="text-texto-secundario">
          Todavía no hay comentarios. Puedes ser la primera persona.
        </p>
      )}
      <ul className="flex flex-col gap-6">
        {lista.elementos.map((c) => (
          <li key={c.id}>
            <Uno
              comentario={c}
              publicacionId={publicacionId}
              alQuitar={quitar}
              alResponder={(r) => agregar(r, c.id)}
            />
            {c.respuestas.length > 0 && (
              <ul
                aria-label={`Respuestas a ${c.autor.nombre}`}
                className="mt-4 ml-5 flex flex-col gap-4 border-l border-borde pl-4 md:ml-13"
              >
                {c.respuestas.map((r) => (
                  <li key={r.id}>
                    <Uno
                      comentario={r}
                      publicacionId={publicacionId}
                      alQuitar={quitar}
                      alResponder={(n) => agregar(n, c.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <VerMas {...lista} />
    </section>
  );
}

function Uno({
  comentario: c,
  publicacionId,
  alQuitar,
  alResponder,
}: {
  comentario: ComentarioBase;
  publicacionId: string;
  alQuitar: (id: string) => void;
  alResponder: (respuesta: ComentarioBase) => void;
}) {
  const { exigirCuenta, avisar } = useSesion();
  const [respondiendo, setRespondiendo] = useState(false);
  const [dialogo, setDialogo] = useState<'menu' | 'borrar' | 'reportar' | null>(
    null,
  );
  const cerrar = () => setDialogo(null);

  async function borrar() {
    cerrar();
    const r = await llamarApi('DELETE', `/comentarios/${c.id}`);
    if (r.ok || r.estado === 404) {
      alQuitar(c.id);
      avisar('Comentario borrado');
    } else avisar(r.mensaje);
  }

  return (
    <article
      aria-label={`Comentario de ${c.autor.nombre}`}
      className="flex gap-3"
    >
      <Avatar nombre={c.autor.nombre} tamano="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold break-words">{c.autor.nombre}</span>
          {c.autor.esArtista && <InsigniaArtista />}
          <HaceCuanto fecha={c.fecha} />
        </div>
        <p className="break-words whitespace-pre-line">{c.texto}</p>
        <div className="-ml-2 flex items-center">
          <button
            type="button"
            aria-expanded={respondiendo}
            onClick={() => exigirCuenta() && setRespondiendo((r) => !r)}
            className="inline-flex min-h-11 items-center rounded-full px-2 font-semibold text-texto-secundario hover:text-texto"
          >
            Responder
            <span className="sr-only"> a {c.autor.nombre}</span>
          </button>
          <BotonReaccion
            ruta={`/comentarios/${c.id}`}
            inicial={c.miReaccion}
            cantidad={c.reacciones}
            de={`el comentario de ${c.autor.nombre}`}
          />
          <button
            type="button"
            aria-label={`Más opciones del comentario de ${c.autor.nombre}`}
            aria-haspopup="dialog"
            onClick={() => setDialogo('menu')}
            className={`text-texto-secundario ${CLASE_BOTON_ICONO}`}
          >
            <IconoPuntos />
          </button>
        </div>
        {respondiendo && (
          <FormularioComentario
            publicacionId={publicacionId}
            respuestaA={c}
            alPublicar={(r) => {
              alResponder(r);
              setRespondiendo(false);
            }}
          />
        )}
      </div>
      {dialogo === 'menu' && (
        <Dialogo titulo="Comentario" alCerrar={cerrar}>
          <ul>
            {c.mio ? (
              <OpcionMenu
                icono={<IconoBasura />}
                destacada
                onClick={() => setDialogo('borrar')}
              >
                Borrar
              </OpcionMenu>
            ) : (
              <OpcionMenu
                icono={<IconoBandera />}
                onClick={() => {
                  cerrar();
                  if (exigirCuenta()) setDialogo('reportar');
                }}
              >
                Reportar
              </OpcionMenu>
            )}
          </ul>
        </Dialogo>
      )}
      {dialogo === 'borrar' && (
        <Dialogo titulo="¿Borrar tu comentario?" alCerrar={cerrar}>
          <p className="mb-4">
            También se borran las respuestas que tenga. No se puede deshacer.
          </p>
          <div className="flex flex-wrap gap-3">
            <Boton
              variante="secundario"
              icono={<IconoBasura />}
              onClick={borrar}
            >
              Borrar
            </Boton>
            <Boton variante="suave" onClick={cerrar}>
              Conservar
            </Boton>
          </div>
        </Dialogo>
      )}
      {dialogo === 'reportar' && (
        <Reportar objeto={{ tipo: 'comentario', id: c.id }} alCerrar={cerrar} />
      )}
    </article>
  );
}

function FormularioComentario({
  publicacionId,
  respuestaA,
  alPublicar,
}: {
  publicacionId: string;
  respuestaA?: ComentarioBase;
  alPublicar: (c: ComentarioBase) => void;
}) {
  const [texto, setTexto] = useState('');
  const f = useFormulario();
  const id = useId();
  const etiqueta = respuestaA
    ? `Responder a ${respuestaA.autor.nombre}`
    : 'Escribe un comentario';

  async function publicar() {
    const { datos, errores } = validar(nuevoComentarioSchema, {
      texto,
      respuestaA: respuestaA?.id,
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', `/publicaciones/${publicacionId}/comentarios`, {
        cuerpo: datos,
        esquema: nuevoSchema,
      }),
    );
    if (r?.ok) {
      setTexto('');
      alPublicar(r.datos);
    }
  }

  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(publicar)}
      className="flex flex-col gap-3"
    >
      <label htmlFor={id} className={respuestaA ? 'font-semibold' : 'sr-only'}>
        {etiqueta}
      </label>
      <div className="flex items-end gap-3">
        <textarea
          id={id}
          value={texto}
          rows={2}
          maxLength={COMENTARIO_MAXIMO}
          autoFocus={respuestaA !== undefined}
          placeholder={respuestaA ? undefined : 'Escribe un comentario…'}
          aria-invalid={f.errores.texto ? true : undefined}
          aria-describedby={f.errores.texto ? `${id}-error` : undefined}
          onChange={(e) => setTexto(e.target.value)}
          className="field-sizing-content max-h-48 min-h-12 min-w-0 flex-1 resize-none rounded-md border border-borde bg-campo px-4 py-3 placeholder:text-texto-secundario"
        />
        <Boton
          type="submit"
          variante="suave"
          aria-disabled={f.enviando}
          aria-busy={f.enviando}
        >
          {f.enviando ? 'Enviando…' : 'Enviar'}
        </Boton>
      </div>
      {f.errores.texto && (
        <p id={`${id}-error`} className="text-error">
          {f.errores.texto}
        </p>
      )}
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
    </form>
  );
}
