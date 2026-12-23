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
import type {
  ArtistaPublico,
  CancionPublica,
  FechaPublica,
  LanzamientoPublico,
} from '@escena/tipos';
import { marcarApertura } from './apertura';
import { esContinuacion } from './continuidad';

/**
 * El lanzamiento de una canción, tal como lo necesitan los temas: el tocadiscos dibuja
 * un solo disco por lanzamiento, con un anillo entre canción y canción.
 */
export type LanzamientoEnCola = Pick<
  LanzamientoPublico,
  'id' | 'titulo' | 'tipo' | 'portadaUrl'
> & {
  /** Todas las canciones del lanzamiento, en orden, aunque la cola solo traiga algunas. */
  pistas: { id: string; duracionSegundos: number }[];
};

/**
 * Una canción en la cola. El audio y los controles van canción por canción;
 * el lanzamiento y el artista viajan con ella para que cada tema la dibuje.
 */
export type CancionEnCola = CancionPublica & {
  /** La portada del lanzamiento. */
  portadaUrl: string;
  lanzamiento: LanzamientoEnCola;
  artista: Pick<
    ArtistaPublico,
    | 'nombre'
    | 'slug'
    | 'colores'
    | 'esEjemplo'
    | 'ciudad'
    | 'generos'
    | 'tema'
    | 'fotoUrl'
    | 'biografiaCorta'
  > & {
    /** Para la tarjeta "Próxima fecha" del reproductor grande. */
    proximaFecha: FechaPublica | null;
  };
};

/** Si el tema nunca avisa que el aparato está listo, el sonido empieza igual. */
export const ESPERA_MAXIMA_MS = 4000;
/** Saltos más cortos que esto no hacen esperar al aparato (no levantan la aguja ni rebobinan). */
const SALTO_QUE_LEVANTA_LA_AGUJA = 3;

type EstadoReproductor = {
  cola: CancionEnCola[];
  indice: number;
  actual: CancionEnCola | null;
  /** La persona quiere escuchar (aunque el sonido aún espere al aparato). */
  reproduciendo: boolean;
  /** El audio está sonando de verdad. */
  sonando: boolean;
  cargando: boolean;
  tiempo: number;
  duracion: number;
  expandido: boolean;
  error: string | null;
  /** Terminó la última canción de la cola. */
  finDeCola: boolean;
  /** Momento de la pausa (ms), para que el plato frene a los 2 minutos. */
  pausadoDesde: number | null;
  /** El sonido espera a que el aparato esté listo (la aguja tocó el disco, la cinta llegó al punto…). */
  espera: { id: number; pendiente: boolean };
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
  /** Un tema visible pide que el sonido espere a su aparato. */
  activarEspera: (activa: boolean) => void;
  /** El tema avisa que el aparato está listo: puede empezar a sonar. */
  confirmarListo: (id: number) => void;
  /** La persona movió el aparato con la mano (levantó la aguja): el sonido se detiene hasta que esté listo otra vez. */
  esperarAlAparato: () => void;
  /** Tiempo exacto de la canción, para animar sin esperar al evento timeupdate. */
  leerTiempo: () => number;
  leerVolumen: () => { volumen: number; silenciado: boolean };
  /**
   * Va a la canción `indice` de la cola, desde el segundo `segundos` (por ejemplo,
   * al arrastrar el brazo hasta el anillo de otra canción del mismo disco).
   */
  irA: (indice: number, segundos: number) => void;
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
 * Los temas (tocadiscos, casete…) son pieles que leen este estado. Una piel puede
 * pedir que el sonido espere a su animación (la aguja); si nunca avisa, suena igual.
 */
export function ReproductorProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [cola, setCola] = useState<CancionEnCola[]>([]);
  const [indice, setIndice] = useState(0);
  const [intencion, setIntencion] = useState<'sonar' | 'pausa'>('pausa');
  const [sonando, setSonando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [duracion, setDuracion] = useState(0);
  const [expandido, setExpandido] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finDeCola, setFinDeCola] = useState(false);
  const [pausadoDesde, setPausadoDesde] = useState<number | null>(null);
  const [espera, setEspera] = useState({ id: 0, pendiente: false });

  const intencionRef = useRef<'sonar' | 'pausa'>('pausa');
  const esperaActiva = useRef(false);
  const contadorEspera = useRef(0);
  const esperaPendiente = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  /** Pausas que hace el propio reproductor (esperando la aguja), no la persona. */
  const pausaPropia = useRef(false);
  const desbloqueado = useRef(false);
  /** La canción que entra sigue a la anterior en el mismo disco: suena sin esperar la aguja. */
  const continua = useRef(false);
  /** Segundo desde el que debe empezar la próxima canción que se cargue. */
  const inicioPendiente = useRef(0);

  const actual = cola[indice] ?? null;
  const audioActual = actual?.audioUrl ?? null;
  const duracionDeclarada = actual?.duracionSegundos ?? 0;

  const fijarIntencion = useCallback((valor: 'sonar' | 'pausa') => {
    intencionRef.current = valor;
    setIntencion(valor);
  }, []);

  const tocar = useCallback(() => {
    audio.current?.play().catch(() => fijarIntencion('pausa'));
  }, [fijarIntencion]);

  const pausarAudio = useCallback(() => {
    const el = audio.current;
    if (el && !el.paused) {
      pausaPropia.current = true;
      el.pause();
    }
  }, []);

  const cancelarEspera = useCallback(() => {
    clearTimeout(temporizador.current);
    if (esperaPendiente.current) {
      esperaPendiente.current = false;
      setEspera({ id: contadorEspera.current, pendiente: false });
    }
  }, []);

  const confirmarListo = useCallback(
    (id: number) => {
      if (id !== contadorEspera.current || !esperaPendiente.current) return;
      cancelarEspera();
      if (intencionRef.current === 'sonar') tocar();
    },
    [cancelarEspera, tocar],
  );

  const programarEspera = useCallback(() => {
    clearTimeout(temporizador.current);
    const id = contadorEspera.current;
    temporizador.current = setTimeout(
      () => confirmarListo(id),
      ESPERA_MAXIMA_MS,
    );
  }, [confirmarListo]);

  /**
   * Safari solo deja sonar un audio más tarde si ya sonó una vez dentro de un toque.
   * Como el sonido espera al aparato (~1 s), en el primer toque se llama a play() y
   * a pause() seguidos: no alcanza a oírse nada y el audio queda permitido.
   */
  const desbloquear = useCallback(() => {
    const el = audio.current;
    if (!el || desbloqueado.current || !el.paused) return;
    desbloqueado.current = true;
    pausaPropia.current = true;
    // play() se interrumpe a propósito: su promesa falla y no es un error.
    el.play().catch(() => undefined);
    el.pause();
  }, []);

  /** La persona quiere escuchar (o cambió la canción mientras escuchaba). */
  const pedirSonido = useCallback(() => {
    fijarIntencion('sonar');
    setFinDeCola(false);
    setPausadoDesde(null);
    if (!esperaActiva.current) {
      cancelarEspera();
      tocar();
      return;
    }
    // El aparato está a la vista: el sonido espera a que avise que está listo.
    pausarAudio();
    contadorEspera.current += 1;
    esperaPendiente.current = true;
    setEspera({ id: contadorEspera.current, pendiente: true });
    desbloquear();
    programarEspera();
  }, [
    cancelarEspera,
    desbloquear,
    fijarIntencion,
    pausarAudio,
    programarEspera,
    tocar,
  ]);

  const pausar = useCallback(() => {
    fijarIntencion('pausa');
    setPausadoDesde(Date.now());
    cancelarEspera();
    pausarAudio();
  }, [cancelarEspera, fijarIntencion, pausarAudio]);

  // Al cambiar de canción (otra dirección de audio), se carga; si la persona quiere escuchar, suena.
  useEffect(() => {
    const el = audio.current;
    if (!el || !audioActual) return;
    setError(null);
    setTiempo(0);
    setDuracion(duracionDeclarada);
    el.src = audioActual;
    if (inicioPendiente.current > 0) {
      el.currentTime = inicioPendiente.current;
      setTiempo(inicioPendiente.current);
      inicioPendiente.current = 0;
    }
    const sinEspera = continua.current;
    continua.current = false;
    if (intencionRef.current !== 'sonar') return;
    if (sinEspera) {
      // La aguja ya va por el surco: cruza el anillo y la canción sigue sola.
      cancelarEspera();
      tocar();
    } else {
      pedirSonido();
    }
  }, [audioActual, duracionDeclarada, pedirSonido, cancelarEspera, tocar]);

  const reproducir = useCallback(
    (nuevaCola: CancionEnCola[], desde = 0) => {
      const posicion = Math.min(Math.max(desde, 0), nuevaCola.length - 1);
      const elegida = nuevaCola[posicion];
      if (!elegida) return;
      const mismaCancion = elegida.audioUrl === audioActual;
      setCola(nuevaCola);
      setIndice(posicion);
      if (mismaCancion) {
        // Ya está cargada: si no sonaba, que suene; si sonaba, sigue igual.
        if (intencionRef.current !== 'sonar') pedirSonido();
      } else {
        // El efecto de arriba la carga y la hace sonar.
        fijarIntencion('sonar');
      }
    },
    [audioActual, fijarIntencion, pedirSonido],
  );

  const alternar = useCallback(() => {
    if (!actual) return;
    if (intencionRef.current === 'sonar') pausar();
    else pedirSonido();
  }, [actual, pausar, pedirSonido]);

  const buscar = useCallback(
    (segundos: number) => {
      const el = audio.current;
      if (!el || !Number.isFinite(segundos)) return;
      const destino = Math.max(0, Math.min(segundos, el.duration || segundos));
      const salto = Math.abs(destino - el.currentTime);
      el.currentTime = destino;
      setTiempo(destino);
      // Con el aparato a la vista, un salto largo lo hace esperar (la aguja se levanta, la cinta corre).
      if (
        intencionRef.current === 'sonar' &&
        esperaActiva.current &&
        salto > SALTO_QUE_LEVANTA_LA_AGUJA
      ) {
        pedirSonido();
      }
    },
    [pedirSonido],
  );

  const siguiente = useCallback(() => {
    if (indice + 1 >= cola.length) return;
    fijarIntencion('sonar');
    setIndice(indice + 1);
  }, [cola.length, fijarIntencion, indice]);

  // Como en cualquier reproductor: si ya pasaron 3 segundos, "Anterior" vuelve al inicio.
  const anterior = useCallback(() => {
    const el = audio.current;
    if ((el && el.currentTime > 3) || indice === 0) {
      buscar(0);
      return;
    }
    fijarIntencion('sonar');
    setIndice(indice - 1);
  }, [buscar, fijarIntencion, indice]);

  const alTerminar = useCallback(() => {
    if (indice + 1 < cola.length) {
      continua.current = esContinuacion(cola[indice], cola[indice + 1]);
      setIndice(indice + 1);
      return;
    }
    // Fin de la cola: el brazo vuelve a su soporte y el plato frena.
    fijarIntencion('pausa');
    setFinDeCola(true);
    setPausadoDesde(null);
  }, [cola, fijarIntencion, indice]);

  const irA = useCallback(
    (destino: number, segundos: number) => {
      if (destino < 0 || destino >= cola.length) return;
      if (destino === indice) {
        buscar(segundos);
        return;
      }
      inicioPendiente.current = Math.max(0, segundos);
      fijarIntencion('sonar');
      setFinDeCola(false);
      setIndice(destino);
    },
    [buscar, cola.length, fijarIntencion, indice],
  );

  const activarEspera = useCallback(
    (activa: boolean) => {
      esperaActiva.current = activa;
      // Si la piel deja de verse mientras esperaba, el sonido empieza ya.
      if (!activa && esperaPendiente.current)
        confirmarListo(contadorEspera.current);
    },
    [confirmarListo],
  );

  const esperarAlAparato = useCallback(() => {
    if (!esperaActiva.current || intencionRef.current !== 'sonar') return;
    if (esperaPendiente.current) programarEspera();
    else pedirSonido();
  }, [pedirSonido, programarEspera]);

  const leerTiempo = useCallback(() => audio.current?.currentTime ?? 0, []);
  const leerVolumen = useCallback(
    () => ({
      volumen: audio.current?.volume ?? 1,
      silenciado: audio.current?.muted ?? false,
    }),
    [],
  );

  useEffect(() => () => clearTimeout(temporizador.current), []);

  // Controles del sistema (pantalla bloqueada, auriculares, teclado multimedia).
  useEffect(() => {
    if (!('mediaSession' in navigator) || !actual) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: actual.titulo,
      artist: actual.artista.nombre,
      artwork: [{ src: actual.portadaUrl }],
    });
    navigator.mediaSession.setActionHandler('play', pedirSonido);
    navigator.mediaSession.setActionHandler('pause', pausar);
    navigator.mediaSession.setActionHandler('previoustrack', anterior);
    navigator.mediaSession.setActionHandler('nexttrack', siguiente);
  }, [actual, anterior, pausar, pedirSonido, siguiente]);

  const valor = useMemo(
    () => ({
      cola,
      indice,
      actual,
      reproduciendo: intencion === 'sonar',
      sonando,
      cargando,
      tiempo,
      duracion,
      expandido,
      error,
      finDeCola,
      pausadoDesde,
      espera,
      reproducir,
      alternar,
      anterior,
      siguiente,
      buscar,
      expandir: () => {
        marcarApertura();
        setExpandido(true);
      },
      cerrar: () => setExpandido(false),
      activarEspera,
      confirmarListo,
      esperarAlAparato,
      leerTiempo,
      leerVolumen,
      irA,
    }),
    [
      cola,
      indice,
      actual,
      intencion,
      sonando,
      cargando,
      tiempo,
      duracion,
      expandido,
      error,
      finDeCola,
      pausadoDesde,
      espera,
      reproducir,
      alternar,
      anterior,
      siguiente,
      buscar,
      activarEspera,
      confirmarListo,
      esperarAlAparato,
      leerTiempo,
      leerVolumen,
      irA,
    ],
  );

  return (
    <ContextoReproductor.Provider value={valor}>
      {children}
      <audio
        ref={audio}
        preload="metadata"
        onPlay={() => setSonando(true)}
        onPause={(e) => {
          setSonando(false);
          // Al terminar una canción también llega "pause": no es una pausa de la persona.
          if (pausaPropia.current || e.currentTarget.ended) {
            pausaPropia.current = false;
            return;
          }
          // Pausa desde fuera (auriculares, sistema): se respeta.
          fijarIntencion('pausa');
          setPausadoDesde(Date.now());
          cancelarEspera();
        }}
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
          fijarIntencion('pausa');
          cancelarEspera();
          setError('No pudimos reproducir esta canción. Inténtalo de nuevo.');
        }}
      />
    </ContextoReproductor.Provider>
  );
}
