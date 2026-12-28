'use client';

import { useId, useSyncExternalStore } from 'react';
import { leerConexion, useCalidad } from '@/componentes/reproductor/calidad';
import { IconoOnda, Interruptor } from '@/componentes/ui';
import { Fila } from './Seccion';

const sinCambios = () => () => {};

/** Una sola elección (alta o sin pérdida) y, con "Sin pérdida", si es solo con wifi. */
export function CalidadDeAudio() {
  const [{ calidad, soloWifi }, elegir] = useCalidad();
  const id = useId();
  // El navegador solo se conoce en el equipo de la persona: en el servidor, null.
  const equipo = useSyncExternalStore(
    sinCambios,
    () =>
      document.createElement('audio').canPlayType('audio/flac') === ''
        ? 'sin-flac'
        : leerConexion(),
    () => null,
  );
  const opciones = [
    {
      valor: 'alta',
      texto: 'Calidad alta',
      detalle:
        'Suena muy bien y gasta menos datos. Baja sola si tu conexión está muy lenta.',
    },
    {
      valor: 'sin-perdida',
      texto: 'Sin pérdida (Hi-Fi)',
      detalle:
        'El sonido completo de la grabación. Gasta unas cinco veces más datos.',
    },
  ] as const;

  return (
    <Fila
      icono={<IconoOnda />}
      titulo="Calidad de audio"
      valor={opciones.find((o) => o.valor === calidad)?.texto}
    >
      <div className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Calidad de audio</legend>
          {opciones.map((o) => (
            <label
              key={o.valor}
              className="flex min-h-14 cursor-pointer items-center gap-3"
            >
              <input
                type="radio"
                name={`${id}-calidad`}
                checked={calidad === o.valor}
                onChange={() => elegir({ calidad: o.valor, soloWifi })}
                className="size-5 shrink-0 accent-accion"
              />
              <span>
                <span className="block font-semibold">{o.texto}</span>
                <span className="block text-texto-secundario">{o.detalle}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {calidad === 'sin-perdida' && (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p id={`${id}-wifi`} className="font-semibold">
                Solo con wifi
              </p>
              <p id={`${id}-wifi-detalle`} className="text-texto-secundario">
                Con datos móviles suena en calidad alta.
              </p>
            </div>
            <Interruptor
              activo={soloWifi}
              alCambiar={(v) => elegir({ calidad, soloWifi: v })}
              etiquetadoPor={`${id}-wifi`}
              descritoPor={`${id}-wifi-detalle`}
            />
          </div>
        )}
        {calidad === 'sin-perdida' && equipo === 'sin-flac' && (
          <p role="status">
            Este navegador no reproduce audio sin pérdida: aquí sonará en
            calidad alta.
          </p>
        )}
        {calidad === 'sin-perdida' && soloWifi && equipo === 'desconocida' && (
          <p role="status">
            Este navegador no nos dice si estás en wifi, así que sonará en
            calidad alta. Para oír sin pérdida, apaga «Solo con wifi».
          </p>
        )}
        <p className="text-texto-secundario">
          La misma calidad para todas las cuentas, sin costo. El audio sin
          pérdida está disponible en las canciones que el artista subió en WAV o
          FLAC. El cambio se aplica desde la siguiente canción y se guarda en
          este equipo.
        </p>
      </div>
    </Fila>
  );
}
