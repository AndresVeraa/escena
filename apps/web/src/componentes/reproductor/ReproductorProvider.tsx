'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { ArtistaPublico, CancionPublica } from '@escena/tipos';

/** Una canción en la cola, con lo que el reproductor necesita saber de su artista. */
export type CancionEnCola = CancionPublica & {
  artista: Pick<
    ArtistaPublico,
    'nombre' | 'slug' | 'colores' | 'esEjemplo' | 'ciudad' | 'generos'
  >;
};

type EstadoReproductor = {
  cola: CancionEnCola[];
  indice: number;
  actual: CancionEnCola | null;
  reproduciendo: boolean;
  cargando: boolean;
  tiempo: number;
  duracion: number;
  expandido: boolean;
  error: string | null;
};

type AccionesReproductor = {
  /** Reemplaza la cola y empieza a sonar la canción `indice`. */
  reproducir: (cola: CancionEnCola[], indice?: number) => void;
  alternar: () => void;
  anterior: () => void;
  siguiente: () => void;
  /** Salta a un momento de la canción, en segundos. */
  buscar: (segundos: number) => void;
  expandir: () => void;
  cerrar: () => void;
};

const ContextoReproductor = createContext<
  (EstadoReproductor & AccionesReproductor) | null
>(null);

export function useReproductor() {
  const contexto = useContext(ContextoReproductor);
  if (!contexto)
    throw new Error('useReproductor debe usarse dentro de ReproductorProvider');
  return contexto;
}

/**
 * Motor de audio único de Escena: un solo elemento <audio> para toda la web.
 * Los temas (tocadiscos, casete…) son solo pieles que leen este estado.
 */
export function ReproductorProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [cola, setCola] = useState<CancionEnCola[]>([]);
  const [indice, setIndice] = useState(0);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [duracion, setDuracion] = useState(0);
  const [expandido, setExpandido] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const actual = cola[indice] ?? null;

  const audioActual = actual?.audioUrl ?? null;
  const duracionDeclarada = actual?.duracionSegundos ?? 0;

  // Al cambiar de canción (otra dirección de audio), se carga y se reproduce.
  useEffect(() => {
    const elemento = audio.current;
    if (!elemento || !audioActual) return;
    setError(null);
    setTiempo(0);
    setDuracion(duracionDeclarada);
    elemento.src = audioActual;
    elemento.play().catch(() => setReproduciendo(false));
  }, [audioActual, duracionDeclarada]);

  const reproducir = useCallback(
    (nuevaCola: CancionEnCola[], desde = 0) => {
      const posicion = Math.min(Math.max(desde, 0), nuevaCola.length - 1);
      const elegida = nuevaCola[posicion];
      if (!elegida) return;
      setCola(nuevaCola);
      setIndice(posicion);
      // Si es la misma canción que ya está cargada, no se reinicia: solo sigue sonando.
      const elemento = audio.current;
      if (elemento && elegida.audioUrl === audioActual && elemento.paused) {
        elemento.play().catch(() => setReproduciendo(false));
      }
    },
    [audioActual],
  );

  const alternar = useCallback(() => {
    const elemento = audio.current;
    if (!elemento || !actual) return;
    if (elemento.paused) elemento.play().catch(() => setReproduciendo(false));
    else elemento.pause();
  }, [actual]);

  const buscar = useCallback((segundos: number) => {
    const elemento = audio.current;
    if (!elemento || !Number.isFinite(segundos)) return;
    elemento.currentTime = Math.max(
      0,
      Math.min(segundos, elemento.duration || segundos),
    );
    setTiempo(elemento.currentTime);
  }, []);

  const siguiente = useCallback(() => {
    setIndice((i) => (i + 1 < cola.length ? i + 1 : i));
  }, [cola.length]);

  // Como en cualquier reproductor: si ya pasaron 3 segundos, "Anterior" vuelve al inicio.
  const anterior = useCallback(() => {
    const elemento = audio.current;
    if (elemento && elemento.currentTime > 3) {
      buscar(0);
      return;
    }
    setIndice((i) => (i > 0 ? i - 1 : i));
    if (indice === 0) buscar(0);
  }, [buscar, indice]);

  const alTerminar = useCallback(() => {
    if (indice + 1 < cola.length) setIndice(indice + 1);
    else setReproduciendo(false);
  }, [indice, cola.length]);

  // Controles del sistema (pantalla bloqueada, auriculares, teclado multimedia).
  useEffect(() => {
    if (!('mediaSession' in navigator) || !actual) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: actual.titulo,
      artist: actual.artista.nombre,
      artwork: [{ src: actual.portadaUrl }],
    });
    navigator.mediaSession.setActionHandler('play', alternar);
    navigator.mediaSession.setActionHandler('pause', alternar);
    navigator.mediaSession.setActionHandler('previoustrack', anterior);
    navigator.mediaSession.setActionHandler('nexttrack', siguiente);
  }, [actual, alternar, anterior, siguiente]);

  const valor = useMemo(
    () => ({
      cola,
      indice,
      actual,
      reproduciendo,
      cargando,
      tiempo,
      duracion,
      expandido,
      error,
      reproducir,
      alternar,
      anterior,
      siguiente,
      buscar,
      expandir: () => setExpandido(true),
      cerrar: () => setExpandido(false),
    }),
    [
      cola,
      indice,
      actual,
      reproduciendo,
      cargando,
      tiempo,
      duracion,
      expandido,
      error,
      reproducir,
      alternar,
      anterior,
      siguiente,
      buscar,
    ],
  );

  return (
    <ContextoReproductor.Provider value={valor}>
      {children}
      <audio
        ref={audio}
        preload="metadata"
        onPlay={() => setReproduciendo(true)}
        onPause={() => setReproduciendo(false)}
        onWaiting={() => setCargando(true)}
        onCanPlay={() => setCargando(false)}
        onPlaying={() => setCargando(false)}
        onTimeUpdate={(e) => setTiempo(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration))
            setDuracion(e.currentTarget.duration);
        }}
        onEnded={alTerminar}
        onError={() => {
          setCargando(false);
          setReproduciendo(false);
          setError('No pudimos reproducir esta canción. Inténtalo de nuevo.');
        }}
      />
    </ContextoReproductor.Provider>
  );
}
