'use client';

import { useEffect, useState } from 'react';
import {
  nuevoSetSchema,
  setsSchema,
  TEXTOS_DERECHOS_SET,
  VERSION_DERECHOS_SET,
  type SetDj,
} from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import {
  AreaTexto,
  Boton,
  Campo,
  Casilla,
  CLASE_CHIP,
  IconoBasura,
  IconoExterno,
  IconoMas,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { leerPistas } from '@/lib/pistas';
import { useSesion } from '@/lib/sesion';
import { formatearTiempo } from '@/lib/tiempo';
import { MuestraAudio } from './MuestraAudio';
import { Panel } from './partes';
import { useSubidas } from './subidas';
import { FilaSubida, ZonaArchivos } from './ZonaArchivos';

/**
 * Sets de DJ. Escena solo aloja los que llevan música propia o con permiso; los demás van
 * como enlace a donde ya están.
 */
export function MisSets({ inicial }: { inicial: SetDj[] }) {
  const { avisar } = useSesion();
  const [sets, setSets] = useState(inicial);
  const [creando, setCreando] = useState(false);
  const [borrando, setBorrando] = useState<string | null>(null);
  const preparando = sets.some(
    (s) => !s.enlace && s.estado !== 'lista' && s.estado !== 'error',
  );
  useEffect(() => {
    if (!preparando) return;
    const cada = setInterval(() => {
      void llamarApi('GET', '/estudio/sets', { esquema: setsSchema }).then(
        (r) => r.ok && setSets(r.datos),
      );
    }, 5000);
    return () => clearInterval(cada);
  }, [preparando]);

  async function borrar(id: string) {
    if (borrando !== id) return setBorrando(id);
    const r = await llamarApi('DELETE', `/estudio/sets/${id}`);
    if (!r.ok) return avisar(r.mensaje);
    setSets((s) => s.filter((x) => x.id !== id));
    avisar('Set eliminado');
  }

  return (
    <div className="flex flex-col gap-6">
      {creando ? (
        <NuevoSet
          alListo={(s) => {
            setSets(s);
            setCreando(false);
          }}
          alCancelar={() => setCreando(false)}
        />
      ) : (
        <Boton
          icono={<IconoMas />}
          className="self-start"
          onClick={() => setCreando(true)}
        >
          Agregar set
        </Boton>
      )}
      {sets.length === 0 && !creando && (
        <Vacio titulo="Todavía no tienes sets.">
          <p className="text-texto-secundario">
            Sube uno con música tuya o con permiso, o enlaza los que ya tienes
            en Mixcloud, SoundCloud o YouTube.
          </p>
        </Vacio>
      )}
      <ul className="flex flex-col gap-4">
        {sets.map((s) => (
          <li
            key={s.id}
            className="flex flex-col gap-4 rounded-lg border border-borde bg-superficie p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-h3 break-words">{s.titulo}</h3>
                <p className={s.error ? 'text-error' : 'text-texto-secundario'}>
                  {s.error ??
                    (s.enlace
                      ? `Enlace a ${new URL(s.enlace).hostname.replace(/^www\./, '')}`
                      : s.audio
                        ? `Set con música propia · ${formatearTiempo(s.audio.duracionSegundos)}`
                        : 'Preparando el audio… Un set largo puede tardar varios minutos.')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {s.enlace && (
                  <a
                    href={s.enlace}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-superficie px-5 font-semibold hover:bg-texto/14"
                  >
                    Abrir <IconoExterno />
                  </a>
                )}
                <Boton
                  variante="suave"
                  icono={<IconoBasura />}
                  aria-label={
                    borrando === s.id
                      ? `Confirmar: eliminar ${s.titulo}`
                      : `Eliminar ${s.titulo}`
                  }
                  onClick={() => void borrar(s.id)}
                >
                  {borrando === s.id ? '¿Seguro? Eliminar' : 'Eliminar'}
                </Boton>
              </div>
            </div>
            {s.audio?.audioUrl && (
              <MuestraAudio
                url={s.audio.audioUrl}
                nombre={s.titulo}
                duracion={s.audio.duracionSegundos}
                picos={s.picos}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function NuevoSet({
  alListo,
  alCancelar,
}: {
  alListo: (sets: SetDj[]) => void;
  alCancelar: () => void;
}) {
  const { subidas, agregar, quitar } = useSubidas();
  const { avisar } = useSesion();
  const f = useFormulario();
  const [clase, setClase] = useState<'propio' | 'enlace'>('propio');
  const [titulo, setTitulo] = useState('');
  const [enlace, setEnlace] = useState('');
  const [lista, setLista] = useState('');
  const [derechos, setDerechos] = useState(false);
  const subida = subidas.findLast((s) => s.proposito === 'set');

  async function crear() {
    f.setErrorGeneral(null);
    let cuerpo: unknown;
    if (clase === 'enlace') cuerpo = { clase, titulo, enlace: enlace.trim() };
    else {
      if (subida?.estado !== 'lista')
        return f.setErrorGeneral(
          subida
            ? 'Espera a que el set termine de subir.'
            : 'Elige el archivo del set.',
        );
      const { pistas, mala } = leerPistas(lista);
      if (mala)
        return f.setErrores({
          pistas: `No entendimos esta línea: «${mala}». Escríbela así: 07:15 Nombre - Artista`,
        });
      cuerpo = {
        clase,
        titulo,
        medioId: subida.id,
        pistas,
        derechos,
        versionDerechos: VERSION_DERECHOS_SET,
      };
    }
    const { datos, errores } = validar(nuevoSetSchema, cuerpo);
    if (!datos) {
      const pistas = Object.entries(errores).find(([k]) =>
        k.startsWith('pistas'),
      )?.[1];
      return f.setErrores({ ...errores, ...(pistas ? { pistas } : {}) });
    }
    const r = await f.enviar(() =>
      llamarApi('POST', '/estudio/sets', {
        cuerpo: datos,
        esquema: setsSchema,
      }),
    );
    if (!r?.ok) return;
    if (clase === 'propio' && subida) quitar(subida.clave);
    avisar('Set agregado');
    alListo(r.datos);
  }

  return (
    <Panel titulo="Nuevo set">
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(crear)}
        className="flex flex-col gap-5"
      >
        <div
          role="group"
          aria-label="Clase de set"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={clase === 'propio'}
            onClick={() => setClase('propio')}
            className={CLASE_CHIP}
          >
            Con música propia
          </button>
          <button
            type="button"
            aria-pressed={clase === 'enlace'}
            onClick={() => setClase('enlace')}
            className={CLASE_CHIP}
          >
            Enlace a otra plataforma
          </button>
        </div>
        <p className="text-texto-secundario">
          {clase === 'propio'
            ? 'Solo si todas las canciones son tuyas o tienes permiso escrito. Si no, usa el enlace.'
            : 'Para sets con música de otros: Mixcloud, SoundCloud o YouTube ya pagan esos derechos.'}
        </p>
        <Campo
          etiqueta="Título"
          maxLength={120}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          error={f.errores.titulo}
        />
        {clase === 'enlace' ? (
          <Campo
            etiqueta="Enlace"
            type="url"
            inputMode="url"
            placeholder="https://"
            maxLength={500}
            value={enlace}
            onChange={(e) => setEnlace(e.target.value)}
            error={f.errores.enlace}
          />
        ) : (
          <>
            {subida ? (
              <ul>
                <FilaSubida s={subida} />
              </ul>
            ) : (
              <ZonaArchivos
                proposito="set"
                texto="Elige el archivo"
                alElegir={(a) => agregar(a, 'set')}
                ayuda="Hasta 400 MB y 3 horas."
              />
            )}
            <AreaTexto
              etiqueta="Lista de canciones"
              ayuda="Una por línea, con el minuto en que empieza."
              placeholder={
                '00:00 Intro - DJ Catumare\n07:15 Resonancia - DJ Catumare'
              }
              rows={8}
              value={lista}
              onChange={(e) => setLista(e.target.value)}
              error={f.errores.pistas}
            />
            <Casilla
              checked={derechos}
              onChange={(e) => setDerechos(e.target.checked)}
              error={f.errores.derechos}
            >
              {TEXTOS_DERECHOS_SET[VERSION_DERECHOS_SET]}
            </Casilla>
          </>
        )}
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" aria-disabled={f.enviando}>
            {f.enviando ? 'Un momento…' : 'Publicar set'}
          </Boton>
          <Boton variante="suave" className="h-[52px]" onClick={alCancelar}>
            Cancelar
          </Boton>
        </div>
      </form>
    </Panel>
  );
}
