'use client';

import { useId, useState } from 'react';
import {
  BPM_MAXIMO,
  BPM_MINIMO,
  lanzamientoEstudioSchema,
  NOMBRES_CREDITO,
  nombreTonalidad,
  nuevoCreditoSchema,
  TIPOS_CREDITO,
  TONALIDADES,
  type AvisoAudio,
  type CancionEstudio,
  type CreadorEncontrado,
  type EditarCancion,
  type LanzamientoEstudio,
  type Tonalidad,
} from '@escena/tipos';
import {
  Boton,
  CLASE_BOTON_ICONO,
  IconoBajar,
  IconoBasura,
  IconoCerrar,
  IconoCheck,
  IconoMas,
  IconoReloj,
  IconoSubir,
  Interruptor,
  Selector,
  unirClases,
} from '@/componentes/ui';
import { llamarApi, type Resultado } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { enMegas } from '@/lib/subida';
import { formatearTiempo } from '@/lib/tiempo';
import { BuscarCreador } from './BuscarCreador';
import { CampoGuardado } from './CampoGuardado';
import { MuestraAudio } from './MuestraAudio';
import { Nota } from './partes';
import type { EnSubida } from './subidas';

type Aplicar = (
  accion: () => Promise<Resultado<LanzamientoEstudio>>,
) => Promise<string | null>;

const segundos = (n = 0) =>
  `${n.toLocaleString('es-CO', { maximumFractionDigits: 0 })} ${Math.round(n) === 1 ? 'segundo' : 'segundos'}`;

/** Qué encontró la revisión automática. Solo avisa: nunca impide publicar. */
function textoAviso(a: AvisoAudio): string {
  switch (a.tipo) {
    case 'silencio-inicio':
      return `Hay ${segundos(a.segundos)} de silencio al comienzo.`;
    case 'silencio-final':
      return `Hay ${segundos(a.segundos)} de silencio al final.`;
    case 'saturado':
      return 'El audio está saturado: en algunas partes se puede oír distorsionado. Si tienes una mezcla con menos volumen, súbela.';
    case 'volumen-bajo':
      return 'Suena más bajito que la mayoría de las canciones.';
    case 'calidad-baja':
      return 'El archivo tiene poca calidad. Si tienes el WAV o el FLAC, súbelo: se oirá mucho mejor.';
  }
}

function estadoAudio(c: CancionEstudio, s?: EnSubida): string {
  if (c.retirada)
    return 'Retirada por moderación. El motivo está en tu correo, con el enlace para apelar.';
  if (c.estado === 'error') return c.error ?? 'No pudimos procesar el archivo.';
  if (c.estado === 'lista')
    return [
      formatearTiempo(c.duracionSegundos),
      c.bpm && `${c.bpm} BPM`,
      c.tonalidad && nombreTonalidad(c.tonalidad),
      c.sinPerdida && 'Sin pérdida',
    ]
      .filter(Boolean)
      .join(' · ');
  if (s?.estado === 'error') return s.mensaje ?? 'No se subió.';
  if (s && s.estado !== 'lista')
    return s.estado === 'subiendo'
      ? `Subiendo ${Math.floor((s.enviado / (s.tamano || 1)) * 100)} %`
      : 'Esperando su turno para subir';
  if (c.estado === 'subiendo')
    return 'La subida quedó a medias. Quítala y elige el archivo otra vez.';
  return 'Preparando el audio…';
}

export function CancionEditable({
  cancion: c,
  numero,
  total,
  subida,
  abierta: alAbrir,
  conCambios,
  editar,
  aplicar,
  mover,
  alBorrar,
}: {
  cancion: CancionEstudio;
  numero: number;
  total: number;
  subida?: EnSubida;
  abierta: boolean;
  /** Publicado: ni el orden ni las canciones cambian. */
  conCambios: boolean;
  editar: (cambio: EditarCancion) => Promise<string | null>;
  aplicar: Aplicar;
  mover: (a: number) => void;
  alBorrar: () => void;
}) {
  const id = useId();
  const { avisar } = useSesion();
  const [abierta, setAbierta] = useState(alAbrir);
  const enLinea = async (p: Promise<string | null>) => {
    const e = await p;
    if (e) avisar(e);
  };
  const silencio = c.avisos.some((a) => a.tipo.startsWith('silencio'));

  async function borrar() {
    const e = await aplicar(() =>
      llamarApi('DELETE', `/estudio/canciones/${c.id}`, {
        esquema: lanzamientoEstudioSchema,
      }),
    );
    if (e) avisar(e);
    else alBorrar();
  }

  return (
    <article
      aria-labelledby={`${id}-titulo`}
      className="rounded-lg border border-borde bg-superficie"
    >
      <div className="flex items-center gap-2 p-3 md:p-4">
        <span className="w-6 shrink-0 text-center text-texto-secundario tabular-nums">
          {numero}
        </span>
        <div className="min-w-0 flex-1">
          <h3
            id={`${id}-titulo`}
            className="truncate font-sans text-cuerpo font-semibold tracking-normal"
          >
            {c.titulo}
          </h3>
          <p
            role="status"
            className={unirClases(
              c.estado === 'error' ? 'text-error' : 'text-texto-secundario',
            )}
          >
            {estadoAudio(c, subida)}
          </p>
        </div>
        {conCambios && total > 1 && (
          <>
            <button
              type="button"
              aria-label={`Subir ${c.titulo} un puesto`}
              disabled={numero === 1}
              onClick={() => mover(numero - 2)}
              className={`${CLASE_BOTON_ICONO} disabled:opacity-30`}
            >
              <IconoSubir />
            </button>
            <button
              type="button"
              aria-label={`Bajar ${c.titulo} un puesto`}
              disabled={numero === total}
              onClick={() => mover(numero)}
              className={`${CLASE_BOTON_ICONO} disabled:opacity-30`}
            >
              <IconoBajar />
            </button>
          </>
        )}
        <Boton
          variante="secundario"
          aria-expanded={abierta}
          aria-controls={`${id}-detalle`}
          aria-label={`${abierta ? 'Cerrar' : 'Editar'} ${c.titulo}`}
          onClick={() => setAbierta(!abierta)}
        >
          {abierta ? 'Cerrar' : 'Editar'}
        </Boton>
      </div>
      {subida && subida.estado === 'subiendo' && (
        <progress
          value={subida.enviado}
          max={subida.tamano || 1}
          aria-label={`Subida de ${c.titulo}`}
          className="barra-subida mx-4 mb-4 block h-1.5 w-[calc(100%-2rem)]"
        />
      )}
      <div
        id={`${id}-detalle`}
        hidden={!abierta}
        className="flex flex-col gap-6 border-t border-borde p-4 md:p-6"
      >
        {c.audioUrl && (
          <MuestraAudio
            url={c.audioUrl}
            nombre={c.titulo}
            duracion={c.duracionSegundos}
          />
        )}
        {c.archivo && (
          <p className="break-words text-texto-secundario">
            {c.archivo}
            {c.tamano && ` · ${enMegas(c.tamano)}`}
          </p>
        )}
        {c.avisos.length > 0 && (
          <Nota>
            <ul className="flex flex-col gap-2">
              {c.avisos.map((a) => (
                <li key={a.tipo}>{textoAviso(a)}</li>
              ))}
            </ul>
            {silencio && (
              <div className="flex flex-wrap gap-3">
                <Boton
                  variante="secundario"
                  onClick={() =>
                    void enLinea(editar({ silencio: 'conservar' }))
                  }
                >
                  Conservar el silencio
                </Boton>
                <Boton
                  variante="secundario"
                  onClick={() => void enLinea(editar({ silencio: 'recortar' }))}
                >
                  Recortarlo
                </Boton>
              </div>
            )}
          </Nota>
        )}
        <CampoGuardado
          etiqueta="Título de la canción"
          valor={c.titulo}
          maxLength={120}
          alGuardar={(titulo) => editar({ titulo })}
        />
        <div className="grid gap-5 md:grid-cols-2">
          <CampoGuardado
            etiqueta="BPM"
            ayuda="Lo detectamos solos. Corrígelo si no es."
            linea={{ inputMode: 'numeric' }}
            valor={c.bpm?.toString() ?? ''}
            maxLength={3}
            alGuardar={(t) => {
              const n = Number(t);
              if (t.trim() === '') return editar({ bpm: null });
              return Number.isInteger(n)
                ? editar({ bpm: n })
                : Promise.resolve(
                    `Escribe un número entre ${BPM_MINIMO} y ${BPM_MAXIMO}.`,
                  );
            }}
          />
          <Selector
            etiqueta="Tonalidad"
            vacia="Sin definir"
            opciones={TONALIDADES.map((t) => ({
              valor: t,
              texto: nombreTonalidad(t),
            }))}
            value={c.tonalidad ?? ''}
            onChange={(e) =>
              void enLinea(
                editar({
                  tonalidad: (e.target.value || null) as Tonalidad | null,
                }),
              )
            }
          />
        </div>
        <CampoGuardado
          etiqueta="La historia detrás de la canción (opcional)"
          ayuda="Es lo que solo está en Escena: cómo nació, qué querías decir."
          valor={c.historia}
          maxLength={5000}
          lineas={5}
          alGuardar={(historia) => editar({ historia })}
        />
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p id={`${id}-explicita`} className="font-semibold">
              Letra explícita
            </p>
            <p id={`${id}-explicita-detalle`} className="text-texto-secundario">
              No se borra ni se castiga: lleva una etiqueta y no se les muestra
              a menores de edad.
              {c.explicitoFijo &&
                ' La marcó moderación, así que no se puede cambiar.'}
            </p>
          </div>
          <Interruptor
            desactivado={c.explicitoFijo}
            activo={c.explicito}
            etiquetadoPor={`${id}-explicita`}
            descritoPor={`${id}-explicita-detalle`}
            alCambiar={(explicito) => void enLinea(editar({ explicito }))}
          />
        </div>
        <Creditos cancion={c} aplicar={aplicar} />
        {conCambios && total > 1 && (
          <Boton
            variante="suave"
            icono={<IconoBasura />}
            className="self-start"
            onClick={() => void borrar()}
          >
            Quitar esta canción
          </Boton>
        )}
      </div>
    </article>
  );
}

const ESTADO_CREDITO = {
  confirmado: { texto: 'Confirmado', Icono: IconoCheck },
  pendiente: { texto: 'Pendiente de confirmar', Icono: IconoReloj },
  rechazado: { texto: 'Dijo que no es suyo', Icono: IconoCerrar },
} as const;

function Creditos({
  cancion,
  aplicar,
}: {
  cancion: CancionEstudio;
  aplicar: Aplicar;
}) {
  const { avisar } = useSesion();
  const [agregando, setAgregando] = useState(false);
  const [tipo, setTipo] = useState('');
  const [quien, setQuien] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});

  async function agregar(creador?: CreadorEncontrado) {
    const { datos, errores } = validar(nuevoCreditoSchema, {
      tipo,
      ...(creador ? { artistaId: creador.id } : { nombre: quien }),
    });
    if (!datos) return setErrores(errores);
    setErrores({});
    const e = await aplicar(() =>
      llamarApi('POST', `/estudio/canciones/${cancion.id}/creditos`, {
        cuerpo: datos,
        esquema: lanzamientoEstudioSchema,
      }),
    );
    if (e) return setErrores({ nombre: e });
    setQuien('');
    setTipo('');
    setAgregando(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h4 className="font-semibold">Créditos</h4>
        <p className="text-texto-secundario">
          Quien tenga perfil en Escena recibe un aviso para confirmarlo cuando
          la canción se publique.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-borde empty:hidden">
        {cancion.creditos.map((k) => {
          const { texto, Icono } = ESTADO_CREDITO[k.estado];
          return (
            <li key={k.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">
                  {k.nombre}
                </span>
                <span className="flex flex-wrap items-center gap-x-3 text-texto-secundario">
                  {NOMBRES_CREDITO[k.tipo]}
                  {k.conPerfil && (
                    <span className="inline-flex items-center gap-1">
                      <Icono className="size-4" />
                      {texto}
                    </span>
                  )}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Quitar a ${k.nombre}, ${NOMBRES_CREDITO[k.tipo]}`}
                onClick={async () => {
                  const e = await aplicar(() =>
                    llamarApi('DELETE', `/estudio/creditos/${k.id}`, {
                      esquema: lanzamientoEstudioSchema,
                    }),
                  );
                  if (e) avisar(e);
                }}
                className={CLASE_BOTON_ICONO}
              >
                <IconoCerrar />
              </button>
            </li>
          );
        })}
      </ul>
      {agregando ? (
        <div className="flex flex-col gap-4 rounded-md border border-borde p-4">
          <Selector
            etiqueta="¿Qué hizo?"
            opciones={TIPOS_CREDITO.map((t) => ({
              valor: t,
              texto: NOMBRES_CREDITO[t],
            }))}
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            error={errores.tipo}
          />
          <BuscarCreador
            etiqueta="¿Quién?"
            ayuda="Escribe su nombre o su @ y elígelo de la lista. Si no tiene perfil, agrega solo el nombre."
            valor={quien}
            alEscribir={setQuien}
            alElegir={(c) => void agregar(c)}
            error={errores.nombre}
          />
          <div className="flex flex-wrap gap-3">
            <Boton variante="secundario" onClick={() => void agregar()}>
              Agregar solo el nombre
            </Boton>
            <Boton variante="suave" onClick={() => setAgregando(false)}>
              Cancelar
            </Boton>
          </div>
        </div>
      ) : (
        <Boton
          variante="secundario"
          icono={<IconoMas />}
          className="self-start"
          onClick={() => setAgregando(true)}
        >
          Agregar crédito
        </Boton>
      )}
    </div>
  );
}
