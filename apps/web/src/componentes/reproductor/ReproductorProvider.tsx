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
import {
  audioFrescoSchema,
  extrasPerfilSchema,
  publicacionSchema,
  type AudioFresco,
  type CancionConContexto,
} from '@escena/tipos';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { marcarApertura } from './apertura';
import { elegirFuente, leerCalidad, leerConexion } from './calidad';
import { esContinuacion } from './continuidad';
import { crearContadorEscucha } from './escuchas';
import { conectarHls, modoHls } from './hls';

/**
 * Una canción en la cola. El audio y los controles van canción por canción; el
 * lanzamiento y el artista viajan con ella para que cada tema la dibuje: el tocadiscos
 * pinta un solo disco por lanzamiento, con un anillo entre canción y canción.
 */
export type CancionEnCola = CancionConContexto;
export type LanzamientoEnCola = CancionEnCola['lanzamiento'];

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
  /** Lo que suena es el archivo sin pérdida (FLAC). */
  sinPerdida: boolean;
  /** El sonido espera a que el aparato esté listo (la aguja tocó el disco, la cinta llegó al punto…). */
  espera: { id: number; pendiente: boolean };
};

type AccionesReproductor = {
  /** Reemplaza la cola y empieza a sonar la canción `indice`, desde el segundo pedido. */
  reproducir: (
    cola: CancionEnCola[],
    indice?: number,
    segundos?: number,
  ) => void;
  /** Reproduce una canción de la lista; si ya es la que suena, la pausa o la sigue. */
  tocarDeLista: (cola: CancionEnCola[], cancionId: string) => void;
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
 * Pide direcciones de audio nuevas: las firmadas vencen y la canción pudo quedarse horas
 * en la cola. null si ya no está disponible para esta persona.
 */
async function renovarAudio(c: CancionEnCola): Promise<AudioFresco | null> {
  if (c.publicacionId) {
    const r = await llamarApi('GET', `/publicaciones/${c.publicacionId}`, {
      esquema: publicacionSchema,
    });
    if (r.ok) return r.datos.audio;
    if (r.estado !== 404) return null;
    // No es de una publicación sino un set de DJ.
    const e = await llamarApi('GET', `/artistas/${c.artista.slug}/extras`, {
      esquema: extrasPerfilSchema,
    });
    return e.ok
      ? (e.datos.sets.find((s) => s.audio?.id === c.id)?.audio ?? null)
      : null;
  }
  const r = await llamarApi('GET', `/canciones/${c.id}/audio`, {
    esquema: audioFrescoSchema,
  });
  return r.ok ? r.datos : null;
}

/**
 * Motor de audio único de Escena: un solo elemento <audio> para toda la web.
 * Los temas (tocadiscos, casete…) son pieles que leen este estado. Una piel puede
 * pedir que el sonido espere a su animación (la aguja); si nunca avisa, suena igual.
 */
export function ReproductorProvider({ children }: { children: ReactNode }) {
  const { explicarBloqueo } = useSesion();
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
  const [sinPerdida, setSinPerdida] = useState(false);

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
  /** Canción a la que ya se le pidió una dirección nueva: se intenta una sola vez. */
  const renovada = useRef<string | null>(null);
  /** Conexión de audio por calidades (hls.js) de la canción cargada. */
  const hls = useRef<{ destroy: () => void } | null>(null);
  /** Sube con cada carga: una conexión que llegó tarde se descarta. */
  const carga = useRef(0);
  const alFallarRef = useRef<() => void>(() => undefined);
  const [contador] = useState(crearContadorEscucha);

  const actual = cola[indice] ?? null;
  // Las canciones se reconocen por su id: la dirección del audio cambia con cada firma.
  const idActual = actual?.id ?? null;
  const duracionDeclarada = actual?.duracionSegundos ?? 0;
  const actualRef = useRef(actual);
  useEffect(() => {
    actualRef.current = actual;
  }, [actual]);

  const fijarIntencion = useCallback((valor: 'sonar' | 'pausa') => {
    intencionRef.current = valor;
    setIntencion(valor);
  }, []);

  const tocar = useCallback(() => {
    audio.current?.play().catch((e: unknown) => {
      // Solo si el navegador no lo permitió. Si se interrumpió por un cambio de canción
      // o falló la descarga, lo resuelven la carga nueva y onError.
      if (e instanceof DOMException && e.name === 'NotAllowedError')
        fijarIntencion('pausa');
    });
  }, [fijarIntencion]);

  const cargarFuente = useCallback(
    (fuentes: AudioFresco, segundos: number, soloAlta = false) => {
      const el = audio.current;
      if (!el) return;
      const elegida = elegirFuente(
        soloAlta ? { ...fuentes, sinPerdidaUrl: null } : fuentes,
        leerCalidad(),
        leerConexion(),
        el.canPlayType('audio/flac') !== '',
      );
      if (!elegida.url) return;
      setSinPerdida(elegida.sinPerdida);
      const id = ++carga.current;
      hls.current?.destroy();
      hls.current = null;
      const lista = soloAlta || elegida.sinPerdida ? null : fuentes.hlsUrl;
      const modo = lista ? modoHls(el) : 'no';
      if (lista && modo === 'hls.js') {
        el.removeAttribute('src');
        const vigente = () => carga.current === id;
        void conectarHls(
          el,
          lista,
          segundos,
          {
            // play() se pidió antes de que hubiera audio: se repite.
            alListo: () => {
              if (
                vigente() &&
                intencionRef.current === 'sonar' &&
                !esperaPendiente.current
              )
                tocar();
            },
            alFallar: () => {
              if (vigente()) alFallarRef.current();
            },
          },
          vigente,
        ).then((conexion) => {
          if (vigente()) hls.current = conexion;
          else conexion?.destroy();
        });
        return;
      }
      el.src = lista && modo === 'navegador' ? lista : elegida.url;
      if (segundos > 0) el.currentTime = segundos;
    },
    [tocar],
  );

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

  // Al cambiar de canción, se carga; si la persona quiere escuchar, suena.
  useEffect(() => {
    const cancion = actualRef.current;
    if (!idActual || !cancion) return;
    const desde = inicioPendiente.current;
    inicioPendiente.current = 0;
    renovada.current = null;
    setError(null);
    setTiempo(desde);
    setDuracion(duracionDeclarada);
    contador.reiniciar(desde);
    cargarFuente(cancion, desde);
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
  }, [
    idActual,
    duracionDeclarada,
    pedirSonido,
    cancelarEspera,
    tocar,
    cargarFuente,
    contador,
  ]);

  const reproducir = useCallback(
    (lista: CancionEnCola[], desde = 0, segundos = 0) => {
      const elegida = lista[Math.min(Math.max(desde, 0), lista.length - 1)];
      if (!elegida) return;
      // Las que no puede escuchar no entran a la cola.
      const nuevaCola = lista.filter((c) => c.audioUrl !== null);
      if (elegida.audioUrl === null) {
        // Pidió esa canción: se le explica. Si pidió la lista entera, empieza en la que sigue.
        const otra = lista
          .slice(lista.indexOf(elegida))
          .find((c) => c.audioUrl !== null);
        if (desde > 0 || !otra) {
          if (elegida.bloqueo) explicarBloqueo(elegida.bloqueo);
          return;
        }
      }
      const posicion = Math.max(
        0,
        nuevaCola.findIndex((c) => c.id === elegida.id),
      );
      const mismaCancion = nuevaCola[posicion]!.id === idActual;
      setCola(nuevaCola);
      setIndice(posicion);
      if (mismaCancion) {
        // Ya está cargada: si no sonaba, que suene; si sonaba, sigue igual.
        if (intencionRef.current !== 'sonar') pedirSonido();
      } else {
        // El efecto de arriba la carga y la hace sonar.
        inicioPendiente.current = segundos;
        fijarIntencion('sonar');
      }
    },
    [explicarBloqueo, fijarIntencion, idActual, pedirSonido],
  );

  const alternar = useCallback(() => {
    if (!actual) return;
    if (intencionRef.current === 'sonar') pausar();
    else pedirSonido();
  }, [actual, pausar, pedirSonido]);

  const tocarDeLista = useCallback(
    (lista: CancionEnCola[], cancionId: string) => {
      if (cancionId === idActual) return alternar();
      const posicion = lista.findIndex((c) => c.id === cancionId);
      const elegida = lista[posicion];
      if (elegida?.bloqueo) explicarBloqueo(elegida.bloqueo);
      else if (elegida) reproducir(lista, posicion);
    },
    [alternar, explicarBloqueo, idActual, reproducir],
  );

  /** Falló el audio: se intenta una vez con direcciones nuevas, en calidad alta. */
  const alFallar = useCallback(async () => {
    const cancion = actualRef.current;
    const el = audio.current;
    if (!cancion || !el) return;
    const segundos = el.currentTime;
    if (renovada.current !== cancion.id) {
      renovada.current = cancion.id;
      const fresco = await renovarAudio(cancion);
      // Mientras tanto pudo cambiar de canción.
      if (actualRef.current?.id !== cancion.id) return;
      if (fresco?.audioUrl) {
        cargarFuente(fresco, segundos, true);
        if (intencionRef.current === 'sonar' && !esperaPendiente.current)
          tocar();
        return;
      }
    }
    setCargando(false);
    fijarIntencion('pausa');
    cancelarEspera();
    setError('No pudimos reproducir esta canción. Inténtalo de nuevo.');
  }, [cancelarEspera, cargarFuente, fijarIntencion, tocar]);

  useEffect(() => {
    alFallarRef.current = () => void alFallar();
  }, [alFallar]);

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

  useEffect(
    () => () => {
      clearTimeout(temporizador.current);
      hls.current?.destroy();
    },
    [],
  );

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
      sinPerdida,
      reproducir,
      tocarDeLista,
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
      sinPerdida,
      reproducir,
      tocarDeLista,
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
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setTiempo(t);
          if (
            actual &&
            !actual.publicacionId &&
            contador.avanzar(t, actual.duracionSegundos)
          )
            void llamarApi('POST', `/canciones/${actual.id}/escucha`);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration))
            setDuracion(e.currentTarget.duration);
        }}
        onEnded={alTerminar}
        onError={() => {
          // Mientras se conecta hls.js el elemento queda sin dirección: no es un fallo.
          if (audio.current?.getAttribute('src')) void alFallar();
        }}
      />
    </ContextoReproductor.Provider>
  );
}
