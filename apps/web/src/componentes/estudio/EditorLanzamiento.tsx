'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  CANCIONES_POR_TIPO,
  cantidadValida,
  editarCancionSchema,
  editarLanzamientoSchema,
  lanzamientoEstudioSchema,
  NOMBRES_TIPO_LANZAMIENTO,
  TEXTOS_DERECHOS,
  TIPOS_LANZAMIENTO,
  VERSION_DERECHOS,
  type EditarCancion,
  type EditarLanzamiento,
  type LanzamientoEstudio,
} from '@escena/tipos';
import {
  Boton,
  Campo,
  Casilla,
  CLASE_CHIP,
  Dialogo,
  IconoBasura,
  IconoFoto,
  IconoMas,
} from '@/componentes/ui';
import { Aviso } from '@/componentes/cuentas/partes';
import { llamarApi, type Resultado } from '@/lib/api';
import { enColombia, fechaLarga, hora } from '@/lib/fechas';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { CampoGuardado } from './CampoGuardado';
import { CancionEditable } from './CancionEditable';
import { EstadoMusica, Nota, PaginaEstudio, Panel } from './partes';
import { Publicada } from './Publicada';
import { useSubidas } from './subidas';
import { BotonSubir } from './SubirArchivo';
import { FilaSubida, ZonaArchivos } from './ZonaArchivos';

const CADA = 3000;
const primerError = (errores: Record<string, string>) =>
  Object.values(errores)[0] ?? 'Revisa este campo.';

/** Paso 2: datos, créditos y publicar. También sirve para editar después. */
export function EditorLanzamiento({
  inicial,
}: {
  inicial: LanzamientoEstudio;
}) {
  const router = useRouter();
  const { avisar, estudio } = useSesion();
  const { subidas, agregar, quitar } = useSubidas();
  const [l, setL] = useState(inicial);
  const [guardado, setGuardado] = useState(false);
  const [derechos, setDerechos] = useState(false);
  const [cuando, setCuando] = useState<'ya' | 'programar'>('ya');
  const [dia, setDia] = useState('');
  const [laHora, setLaHora] = useState('19:00');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [recienPublicado, setRecienPublicado] = useState(false);
  const [nuevas, setNuevas] = useState(false);
  /** Sube con cada cambio propio: lo que se pidió antes ya no vale. */
  const version = useRef(0);
  const ruta = `/estudio/lanzamientos/${l.id}`;
  const publicado = l.estado === 'publicado';
  const borrador = l.estado === 'borrador';

  const preparando = l.canciones.some(
    (c) => c.estado !== 'lista' && c.estado !== 'error',
  );
  useEffect(() => {
    if (!preparando) return;
    let vigente = true;
    const cada = setInterval(() => {
      const v = version.current;
      void llamarApi('GET', `/estudio/lanzamientos/${l.id}`, {
        esquema: lanzamientoEstudioSchema,
      }).then((r) => {
        if (vigente && r.ok && v === version.current) setL(r.datos);
      });
    }, CADA);
    return () => {
      vigente = false;
      clearInterval(cada);
    };
  }, [preparando, l.id]);

  /** Aplica un cambio y muestra lo que respondió la API. Devuelve el error, o null. */
  async function aplicar(
    accion: () => Promise<Resultado<LanzamientoEstudio>>,
  ): Promise<string | null> {
    version.current += 1;
    setGuardado(false);
    const r = await accion();
    version.current += 1;
    if (!r.ok) return r.mensaje;
    setL(r.datos);
    setGuardado(true);
    return null;
  }
  const editar = (cambio: EditarLanzamiento) => {
    const { datos, errores } = validar(editarLanzamientoSchema, cambio);
    if (!datos) return Promise.resolve(primerError(errores));
    return aplicar(() =>
      llamarApi('PATCH', ruta, {
        cuerpo: datos,
        esquema: lanzamientoEstudioSchema,
      }),
    );
  };
  const editarCancion = (id: string, cambio: EditarCancion) => {
    const { datos, errores } = validar(editarCancionSchema, cambio);
    if (!datos) return Promise.resolve(primerError(errores));
    return aplicar(() =>
      llamarApi('PATCH', `/estudio/canciones/${id}`, {
        cuerpo: datos,
        esquema: lanzamientoEstudioSchema,
      }),
    );
  };
  const enLinea = async (promesa: Promise<string | null>) => {
    const e = await promesa;
    if (e) avisar(e);
  };

  async function mover(i: number, a: number) {
    const canciones = [...l.canciones];
    const [c] = canciones.splice(i, 1);
    canciones.splice(a, 0, c!);
    const antes = l;
    setL({ ...l, canciones });
    version.current += 1;
    const r = await llamarApi('POST', `${ruta}/orden`, {
      cuerpo: { canciones: canciones.map((x) => x.id) },
    });
    if (r.ok) setGuardado(true);
    else {
      setL(antes);
      avisar(r.mensaje);
    }
  }

  // Archivos nuevos para este mismo lanzamiento: entran apenas tienen permiso.
  const deAqui = nuevas
    ? subidas.filter(
        (s) =>
          s.proposito === 'cancion' &&
          !l.canciones.some((c) => c.medioId === s.id),
      )
    : [];
  const porAgregar = deAqui.filter((s) => s.id && s.estado !== 'error');

  async function agregarCanciones() {
    setOcupado(true);
    const e = await aplicar(() =>
      llamarApi('POST', `${ruta}/canciones`, {
        cuerpo: { medios: porAgregar.map((s) => s.id) },
        esquema: lanzamientoEstudioSchema,
      }),
    );
    setOcupado(false);
    if (e) avisar(e);
    else setNuevas(false);
  }

  const fallida = l.canciones.some((c) => c.estado === 'error');
  const tipoValido = cantidadValida(l.tipo, l.canciones.length);
  const falta = fallida
    ? 'Quita o vuelve a subir la canción que no se pudo procesar.'
    : !tipoValido
      ? `Un ${NOMBRES_TIPO_LANZAMIENTO[l.tipo]} lleva de ${CANCIONES_POR_TIPO[l.tipo].min} a ${CANCIONES_POR_TIPO[l.tipo].max} canciones. Cambia el tipo.`
      : preparando
        ? 'Estamos preparando el audio. Podrás publicar cuando todas las canciones estén listas.'
        : cuando === 'programar' && !enColombia(dia, laHora)
          ? 'Elige el día y la hora.'
          : !derechos
            ? 'Marca la casilla de derechos para poder publicar.'
            : null;

  async function publicar() {
    if (falta || ocupado) return;
    setOcupado(true);
    setError(null);
    const e = await aplicar(() =>
      llamarApi('POST', `${ruta}/publicar`, {
        cuerpo: {
          derechos: true,
          versionDerechos: VERSION_DERECHOS,
          ...(cuando === 'programar'
            ? { publicarEn: enColombia(dia, laHora)! }
            : {}),
        },
        esquema: lanzamientoEstudioSchema,
      }),
    );
    setOcupado(false);
    if (e) return setError(e);
    setRecienPublicado(true);
    window.scrollTo(0, 0);
  }

  async function aBorrador() {
    setOcupado(true);
    await enLinea(
      aplicar(() =>
        llamarApi('POST', `${ruta}/borrador`, {
          esquema: lanzamientoEstudioSchema,
        }),
      ),
    );
    setOcupado(false);
  }

  async function borrar() {
    setOcupado(true);
    const r = await llamarApi('DELETE', ruta);
    setOcupado(false);
    setBorrando(false);
    if (!r.ok) return avisar(r.mensaje);
    avisar('Lanzamiento eliminado');
    router.replace('/estudio/musica');
    router.refresh();
  }

  if (recienPublicado) return <Publicada l={l} />;

  return (
    <PaginaEstudio
      volver="/estudio/musica"
      ancho="lectura"
      titulo={l.titulo}
      detalle={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <EstadoMusica estado={l.estado} />
          {l.publicarEn && l.estado === 'programado' && (
            <span>
              Sale el {fechaLarga(l.publicarEn)}, {hora(l.publicarEn)}
            </span>
          )}
          <span role="status">
            {guardado ? 'Cambios guardados' : 'Los cambios se guardan solos'}
          </span>
        </span>
      }
    >
      <Panel titulo="El lanzamiento">
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex flex-col items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={l.portadaUrl}
              alt={l.sinPortada ? 'Sin portada todavía' : 'Portada'}
              width={176}
              height={176}
              className="size-44 rounded-md object-cover"
            />
            <BotonSubir
              proposito="imagen"
              icono={<IconoFoto />}
              alListo={(m) => void enLinea(editar({ portadaId: m.id }))}
            >
              {l.sinPortada ? 'Subir portada' : 'Cambiar portada'}
            </BotonSubir>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <CampoGuardado
              etiqueta="Título"
              valor={l.titulo}
              maxLength={120}
              alGuardar={(titulo) => editar({ titulo })}
            />
            <div role="group" aria-label="Tipo de lanzamiento">
              <p aria-hidden="true" className="mb-2 font-semibold">
                Tipo
              </p>
              <div className="flex flex-wrap gap-2">
                {TIPOS_LANZAMIENTO.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={l.tipo === t}
                    disabled={!cantidadValida(t, l.canciones.length)}
                    onClick={() => void enLinea(editar({ tipo: t }))}
                    className={`${CLASE_CHIP} disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {NOMBRES_TIPO_LANZAMIENTO[t]}
                  </button>
                ))}
              </div>
            </div>
            <CampoGuardado
              etiqueta="Fecha en que salió"
              ayuda="Si ya estaba en otras plataformas, pon la fecha original."
              linea={{ type: 'date' }}
              valor={l.fecha}
              maxLength={10}
              alGuardar={(fecha) =>
                fecha ? editar({ fecha }) : Promise.resolve('Elige una fecha.')
              }
            />
          </div>
        </div>
      </Panel>

      <section aria-label="Canciones" className="flex flex-col gap-4">
        <h2 className="text-h3 md:text-h2">
          {l.canciones.length === 1
            ? '1 canción'
            : `${l.canciones.length} canciones`}
        </h2>
        <ol className="flex flex-col gap-4">
          {l.canciones.map((c, i) => (
            <li key={c.id}>
              <CancionEditable
                cancion={c}
                numero={i + 1}
                total={l.canciones.length}
                subida={subidas.find((s) => s.id === c.medioId)}
                abierta={l.canciones.length === 1}
                conCambios={!publicado}
                editar={(cambio) => editarCancion(c.id, cambio)}
                aplicar={aplicar}
                mover={(a) => void mover(i, a)}
                alBorrar={() => {
                  const s = subidas.find((x) => x.id === c.medioId);
                  if (s) quitar(s.clave);
                }}
              />
            </li>
          ))}
        </ol>
        {!publicado &&
          (nuevas ? (
            <div className="flex flex-col gap-4">
              <ZonaArchivos
                proposito="cancion"
                varios
                texto="Elige los archivos"
                alElegir={(a) => agregar(a, 'cancion')}
                ayuda="WAV, FLAC, AIFF, MP3 o M4A, hasta 200 MB cada uno."
              />
              <ul className="flex flex-col gap-3 empty:hidden">
                {deAqui.map((s) => (
                  <FilaSubida key={s.clave} s={s} />
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <Boton
                  variante="secundario"
                  aria-disabled={porAgregar.length === 0 || ocupado}
                  onClick={() => void agregarCanciones()}
                >
                  Agregar al lanzamiento
                </Boton>
                <Boton variante="suave" onClick={() => setNuevas(false)}>
                  Cancelar
                </Boton>
              </div>
            </div>
          ) : (
            <Boton
              variante="secundario"
              icono={<IconoMas />}
              className="self-start"
              onClick={() => setNuevas(true)}
            >
              Agregar canciones
            </Boton>
          ))}
      </section>

      {borrador ? (
        <Panel titulo="Publicar">
          {estudio?.verificacion !== 'verificado' && (
            <Nota>
              <p>
                Tu perfil todavía no está verificado. Puedes dejar todo listo:
                lo que publiques se verá cuando quede verificado.
              </p>
            </Nota>
          )}
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 font-semibold">¿Cuándo sale?</legend>
            {(['ya', 'programar'] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cuando === c}
                onClick={() => setCuando(c)}
                className={CLASE_CHIP}
              >
                {c === 'ya' ? 'Publicar ahora' : 'Programar lanzamiento'}
              </button>
            ))}
          </fieldset>
          {cuando === 'programar' && (
            <div className="grid gap-4 md:grid-cols-2">
              <Campo
                etiqueta="Día"
                type="date"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
              />
              <Campo
                etiqueta="Hora (Colombia)"
                type="time"
                value={laHora}
                onChange={(e) => setLaHora(e.target.value)}
              />
            </div>
          )}
          <Casilla
            checked={derechos}
            onChange={(e) => setDerechos(e.target.checked)}
          >
            {TEXTOS_DERECHOS[VERSION_DERECHOS]}
          </Casilla>
          {falta && (
            <p id="falta-para-publicar" className="text-texto-secundario">
              {falta}
            </p>
          )}
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton
            aria-disabled={falta !== null || ocupado}
            aria-describedby={falta ? 'falta-para-publicar' : undefined}
            onClick={() => void publicar()}
          >
            {ocupado
              ? 'Un momento…'
              : cuando === 'ya'
                ? 'Publicar ahora'
                : 'Programar lanzamiento'}
          </Boton>
        </Panel>
      ) : (
        <Panel
          titulo={publicado ? 'Dejar de mostrarlo' : 'Cambiar la fecha'}
          detalle={
            publicado
              ? 'Al pasarlo a borrador deja de verse en tu perfil. Las escuchas y las historias se conservan.'
              : 'Pásalo a borrador para elegir otra fecha o publicarlo ya.'
          }
        >
          <Boton
            variante="secundario"
            className="self-start"
            aria-disabled={ocupado}
            onClick={() => void aBorrador()}
          >
            Pasar a borrador
          </Boton>
        </Panel>
      )}

      <Boton
        variante="suave"
        icono={<IconoBasura />}
        className="self-start"
        onClick={() => setBorrando(true)}
      >
        Eliminar lanzamiento
      </Boton>
      {borrando && (
        <Dialogo
          titulo={`¿Eliminar «${l.titulo}»?`}
          alCerrar={() => setBorrando(false)}
        >
          <div className="flex flex-col gap-4">
            <p>
              Se borran{' '}
              {l.canciones.length === 1 ? 'la canción' : 'las canciones'}, su
              audio, sus historias y sus créditos. No se puede deshacer.
            </p>
            <Boton
              variante="secundario"
              icono={<IconoBasura />}
              aria-disabled={ocupado}
              onClick={() => void borrar()}
            >
              Eliminar para siempre
            </Boton>
            <Boton variante="suave" onClick={() => setBorrando(false)}>
              No, conservarlo
            </Boton>
          </div>
        </Dialogo>
      )}
    </PaginaEstudio>
  );
}
