'use client';

import { useEffect, useRef, useState } from 'react';
import { DURACION_MAXIMA, type EstadoDeMedio } from '@escena/tipos';
import { Boton, IconoMicrofono, IconoParar } from '@/componentes/ui';
import { formatearTiempo } from '@/lib/tiempo';
import { MuestraAudio } from './MuestraAudio';
import { BotonSubir, textoAvance, useSubirArchivo } from './SubirArchivo';

/**
 * Grabar con el micrófono o subir un audio. El micrófono solo se enciende al tocar
 * "Grabar" y se apaga al terminar; nada sale del equipo hasta tocar "Usar esta grabación".
 */
export function GrabarVoz({
  proposito,
  alListo,
}: {
  proposito: 'marca-voz' | 'audio-publicacion';
  alListo: (medio: EstadoDeMedio) => void;
}) {
  const maximo = DURACION_MAXIMA[proposito];
  const grabadora = useRef<MediaRecorder | null>(null);
  const [segundos, setSegundos] = useState<number | null>(null);
  const [toma, setToma] = useState<{
    archivo: File;
    url: string;
    duracion: number;
  } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const { subir, avance, error, ocupado } = useSubirArchivo(proposito);
  const grabando = segundos !== null;

  useEffect(
    () => () => {
      grabadora.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => () => void (toma && URL.revokeObjectURL(toma.url)), [toma]);
  useEffect(() => {
    if (!grabando) return;
    const cada = setInterval(() => setSegundos((s) => (s ?? 0) + 1), 1000);
    return () => clearInterval(cada);
  }, [grabando]);
  useEffect(() => {
    if (segundos !== null && segundos >= maximo) grabadora.current?.stop();
  }, [segundos, maximo]);

  async function grabar() {
    setAviso(null);
    setToma(null);
    if (!('mediaDevices' in navigator) || !('MediaRecorder' in window))
      return setAviso(
        'Este navegador no puede grabar. Graba con tu celular y sube el archivo.',
      );
    let microfono: MediaStream;
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setAviso(
        'No pudimos usar el micrófono. Dale permiso en el navegador o sube un archivo.',
      );
    }
    const g = new MediaRecorder(microfono);
    const partes: Blob[] = [];
    const inicio = Date.now();
    g.ondataavailable = (e) => partes.push(e.data);
    g.onstop = () => {
      microfono.getTracks().forEach((t) => t.stop());
      setSegundos(null);
      const tipo = g.mimeType || 'audio/webm';
      const extension = tipo.includes('mp4')
        ? 'm4a'
        : tipo.includes('ogg')
          ? 'ogg'
          : 'webm';
      const archivo = new File(partes, `grabacion.${extension}`, {
        type: tipo,
      });
      setToma({
        archivo,
        url: URL.createObjectURL(archivo),
        duracion: Math.max(1, Math.round((Date.now() - inicio) / 1000)),
      });
    };
    grabadora.current = g;
    g.start();
    setSegundos(0);
  }

  return (
    <div className="flex flex-col gap-4">
      {toma && !grabando && (
        <MuestraAudio
          url={toma.url}
          nombre="tu grabación"
          duracion={toma.duracion}
        />
      )}
      <div className="flex flex-wrap items-start gap-3">
        {toma && !grabando && (
          <Boton
            variante="secundario"
            aria-disabled={ocupado}
            onClick={async () => {
              const m = await subir(toma.archivo);
              if (!m) return;
              setToma(null);
              alListo(m);
            }}
          >
            <span role="status">
              {avance !== null ? textoAvance(avance) : 'Usar esta grabación'}
            </span>
          </Boton>
        )}
        {grabando ? (
          <Boton
            variante="secundario"
            icono={<IconoParar />}
            onClick={() => grabadora.current?.stop()}
          >
            Terminar · {formatearTiempo(segundos)}
          </Boton>
        ) : (
          <Boton
            variante="secundario"
            icono={<IconoMicrofono />}
            aria-disabled={ocupado}
            onClick={() => void grabar()}
          >
            {toma ? 'Grabar de nuevo' : 'Grabar'}
          </Boton>
        )}
        {!toma && !grabando && (
          <BotonSubir proposito={proposito} alListo={alListo}>
            Subir un audio
          </BotonSubir>
        )}
      </div>
      <p className="text-texto-secundario">
        Hasta {maximo < 60 ? `${maximo} segundos` : `${maximo / 60} minutos`}.
      </p>
      {(aviso ?? error) && (
        <p role="alert" className="text-error">
          {aviso ?? error}
        </p>
      )}
    </div>
  );
}
