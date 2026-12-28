'use client';

import { useEffect, useState } from 'react';
import {
  AMBIENTES,
  beatPropioSchema,
  beatsPropiosSchema,
  editarBeatSchema,
  GENEROS,
  NOMBRES_AMBIENTE,
  nombreTonalidad,
  TEXTOS_DERECHOS,
  TONALIDADES,
  VERSION_DERECHOS,
  type BeatPropio,
} from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import {
  Boton,
  Campo,
  Casilla,
  Dialogo,
  IconoBasura,
  IconoCandado,
  IconoLapiz,
  Selector,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { EstadoMusica } from './partes';
import { useSubidas } from './subidas';
import { TarjetaBeat } from './TarjetaBeat';
import { FilaSubida, ZonaArchivos } from './ZonaArchivos';

/** Subir beats y administrarlos. Cada archivo que llega se vuelve un beat en borrador. */
export function MisBeats({
  inicial,
  conMarcaVoz,
}: {
  inicial: BeatPropio[];
  conMarcaVoz: boolean;
}) {
  const { avisar } = useSesion();
  const { subidas, agregar, quitar } = useSubidas();
  const [beats, setBeats] = useState(inicial);
  const [editando, setEditando] = useState<string | null>(null);
  const subiendo = subidas.filter((s) => s.proposito === 'beat');
  const preparando = beats.some(
    (b) => b.estado !== 'lista' && b.estado !== 'error',
  );
  const elEditado = beats.find((b) => b.id === editando);
  const cambiar = (b: BeatPropio) =>
    setBeats((todos) => todos.map((x) => (x.id === b.id ? b : x)));

  // El archivo terminó de subir: se crea el beat y sale de la lista de subidas.
  const terminada = subiendo.find((s) => s.estado === 'lista' && s.id);
  useEffect(() => {
    if (!terminada) return;
    let vigente = true;
    void llamarApi('POST', '/estudio/beats', {
      cuerpo: { medioId: terminada.id },
      esquema: beatPropioSchema,
    }).then((r) => {
      if (!vigente) return;
      quitar(terminada.clave);
      if (r.ok) {
        setBeats((todos) => [
          r.datos,
          ...todos.filter((b) => b.id !== r.datos.id),
        ]);
      } else avisar(r.mensaje);
    });
    return () => {
      vigente = false;
    };
    // Una por archivo: la clave no cambia mientras se crea.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminada?.clave]);

  useEffect(() => {
    if (!preparando) return;
    const cada = setInterval(() => {
      void llamarApi('GET', '/estudio/beats/mios', {
        esquema: beatsPropiosSchema,
      }).then((r) => r.ok && setBeats(r.datos));
    }, 3000);
    return () => clearInterval(cada);
  }, [preparando]);

  return (
    <div className="flex flex-col gap-6">
      <ZonaArchivos
        proposito="beat"
        varios
        texto="Subir beats"
        alElegir={(a) => agregar(a, 'beat')}
        ayuda={
          <p>
            {conMarcaVoz
              ? 'Les ponemos tu marca de voz solos.'
              : 'Consejo: graba tu marca de voz en «Editar perfil» para proteger tus muestras.'}{' '}
            Nadie puede descargarlos desde Escena.
          </p>
        }
      />
      <ul className="flex flex-col gap-3 empty:hidden">
        {subiendo
          .filter((s) => s !== terminada)
          .map((s) => (
            <FilaSubida key={s.clave} s={s} />
          ))}
      </ul>
      {beats.length === 0 ? (
        <Vacio titulo="Todavía no tienes beats.">
          <p className="text-texto-secundario">
            Quedan en borrador hasta que los publiques en el catálogo.
          </p>
        </Vacio>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {beats.map((b) => (
            <li key={b.id}>
              <TarjetaBeat
                beat={b}
                acciones={
                  <>
                    {b.retirado ? (
                      <p className="font-semibold">Retirado por moderación</p>
                    ) : b.estado === 'lista' ? (
                      <EstadoMusica
                        estado={b.publicado ? 'publicado' : 'borrador'}
                      />
                    ) : (
                      <p
                        role="status"
                        className={
                          b.estado === 'error'
                            ? 'text-error'
                            : 'text-texto-secundario'
                        }
                      >
                        {b.error ?? 'Preparando el audio…'}
                      </p>
                    )}
                    <Boton
                      variante="suave"
                      icono={<IconoLapiz />}
                      aria-label={`Editar ${b.titulo}`}
                      onClick={() => setEditando(b.id)}
                    >
                      Editar
                    </Boton>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {elEditado && (
        <EditarBeat
          key={elEditado.id}
          beat={elEditado}
          conMarcaVoz={conMarcaVoz}
          alCambiar={cambiar}
          alBorrar={() => {
            setBeats((todos) => todos.filter((b) => b.id !== elEditado.id));
            setEditando(null);
          }}
          alCerrar={() => setEditando(null)}
        />
      )}
    </div>
  );
}

function EditarBeat({
  beat,
  conMarcaVoz,
  alCambiar,
  alBorrar,
  alCerrar,
}: {
  beat: BeatPropio;
  conMarcaVoz: boolean;
  alCambiar: (b: BeatPropio) => void;
  alBorrar: () => void;
  alCerrar: () => void;
}) {
  const { avisar } = useSesion();
  const f = useFormulario();
  const [v, setV] = useState({
    titulo: beat.titulo,
    bpm: beat.bpm?.toString() ?? '',
    tonalidad: beat.tonalidad ?? '',
    genero: beat.genero ?? '',
    ambiente: beat.ambiente ?? '',
    licenciarUrl: beat.licenciarUrl ?? '',
  });
  const [derechos, setDerechos] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const poner = (cambio: Partial<typeof v>) => setV({ ...v, ...cambio });
  const ruta = `/estudio/beats/${beat.id}`;

  async function guardar(publicar: boolean) {
    const { datos, errores } = validar(editarBeatSchema, {
      titulo: v.titulo,
      bpm: v.bpm.trim() ? Number(v.bpm) : null,
      tonalidad: v.tonalidad || null,
      genero: v.genero || null,
      ambiente: v.ambiente || null,
      licenciarUrl: v.licenciarUrl.trim() || null,
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(async () => {
      const g = await llamarApi('PATCH', ruta, {
        cuerpo: datos,
        esquema: beatPropioSchema,
      });
      if (!g.ok || !publicar) return g;
      alCambiar(g.datos);
      return llamarApi('POST', `${ruta}/publicar`, {
        cuerpo: { derechos: true, versionDerechos: VERSION_DERECHOS },
        esquema: beatPropioSchema,
      });
    });
    if (!r?.ok) return;
    alCambiar(r.datos);
    avisar(publicar ? 'Beat publicado en el catálogo' : 'Beat guardado');
    alCerrar();
  }
  async function accion(cual: 'retirar' | 'proteger', mensaje: string) {
    const r = await f.enviar(() =>
      llamarApi('POST', `${ruta}/${cual}`, { esquema: beatPropioSchema }),
    );
    if (!r?.ok) return;
    alCambiar(r.datos);
    avisar(mensaje);
    alCerrar();
  }
  async function borrar() {
    if (!borrando) return setBorrando(true);
    const r = await f.enviar(() => llamarApi('DELETE', ruta));
    if (r?.ok) {
      avisar('Beat eliminado');
      alBorrar();
    }
  }

  return (
    <Dialogo titulo="Editar beat" alCerrar={alCerrar}>
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(() => guardar(false))}
        className="flex flex-col gap-5"
      >
        <Campo
          etiqueta="Nombre del beat"
          maxLength={120}
          value={v.titulo}
          onChange={(e) => poner({ titulo: e.target.value })}
          error={f.errores.titulo}
        />
        <div className="grid grid-cols-2 gap-3">
          <Campo
            etiqueta="BPM"
            inputMode="numeric"
            maxLength={3}
            value={v.bpm}
            onChange={(e) => poner({ bpm: e.target.value })}
            error={f.errores.bpm && 'Entre 40 y 240.'}
          />
          <Selector
            etiqueta="Tonalidad"
            vacia="Sin definir"
            opciones={TONALIDADES.map((t) => ({
              valor: t,
              texto: nombreTonalidad(t),
            }))}
            value={v.tonalidad}
            onChange={(e) =>
              poner({ tonalidad: e.target.value as typeof v.tonalidad })
            }
          />
        </div>
        <Selector
          etiqueta="Género"
          vacia="Sin definir"
          opciones={GENEROS.map((g) => ({ valor: g, texto: g }))}
          value={v.genero}
          onChange={(e) => poner({ genero: e.target.value })}
          error={f.errores.genero}
        />
        <Selector
          etiqueta="Ambiente"
          vacia="Sin definir"
          opciones={AMBIENTES.map((a) => ({
            valor: a,
            texto: NOMBRES_AMBIENTE[a],
          }))}
          value={v.ambiente}
          onChange={(e) =>
            poner({ ambiente: e.target.value as typeof v.ambiente })
          }
        />
        <Campo
          etiqueta="Enlace para licenciarlo (opcional)"
          ayuda="A donde ya lo vendes. Escena no cobra nada. Sin enlace, te escriben por Mensajes."
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={500}
          value={v.licenciarUrl}
          onChange={(e) => poner({ licenciarUrl: e.target.value })}
          error={f.errores.licenciarUrl}
        />
        {conMarcaVoz && !beat.protegida && beat.estado === 'lista' && (
          <Boton
            variante="secundario"
            icono={<IconoCandado />}
            aria-disabled={f.enviando}
            onClick={() =>
              void accion('proteger', 'Estamos poniendo tu marca de voz')
            }
          >
            Poner mi marca de voz
          </Boton>
        )}
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        {beat.publicado ? (
          <>
            <Boton type="submit" aria-disabled={f.enviando}>
              Guardar cambios
            </Boton>
            <Boton
              variante="suave"
              aria-disabled={f.enviando}
              onClick={() =>
                void accion('retirar', 'Ya no está en el catálogo')
              }
            >
              Retirar del catálogo
            </Boton>
          </>
        ) : (
          <>
            <Casilla
              checked={derechos}
              onChange={(e) => setDerechos(e.target.checked)}
            >
              {TEXTOS_DERECHOS[VERSION_DERECHOS]}
            </Casilla>
            {(!derechos || beat.estado !== 'lista') && (
              <p id="falta-beat" className="text-texto-secundario">
                {beat.estado !== 'lista'
                  ? 'Podrás publicarlo cuando el audio esté listo.'
                  : 'Marca la casilla de derechos para publicarlo.'}
              </p>
            )}
            <Boton
              aria-disabled={!derechos || beat.estado !== 'lista' || f.enviando}
              aria-describedby="falta-beat"
              onClick={() => void guardar(true)}
            >
              Publicar en el catálogo
            </Boton>
            <Boton
              type="submit"
              variante="secundario"
              aria-disabled={f.enviando}
            >
              Guardar como borrador
            </Boton>
          </>
        )}
        <Boton
          variante="suave"
          icono={<IconoBasura />}
          aria-disabled={f.enviando}
          onClick={() => void borrar()}
        >
          {borrando ? 'Sí, eliminar para siempre' : 'Eliminar beat'}
        </Boton>
      </form>
    </Dialogo>
  );
}
