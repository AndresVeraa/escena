import type { EventoTema, Pedido } from '../contrato';
import { cuentaDelContador, giro, posicionEnCinta, type Rollo } from './cinta';

/**
 * Motor físico del casete. No dibuja nada: recibe el estado actual, el objetivo
 * que pide el reproductor y el tiempo transcurrido, y devuelve el estado siguiente.
 * Como el del tocadiscos, nunca encola animaciones: en cada fotograma se dirige al
 * objetivo desde donde está.
 */

/** Sencillos en casete corto; EP y álbumes en casete normal (los álbumes, con lado A y B). */
export type FormatoCasete = 'corto' | 'normal';

export const TECLAS = [
  'expulsar',
  'retroceder',
  'reproducir',
  'adelantar',
  'detener',
  'pausa',
] as const;
export type Tecla = (typeof TECLAS)[number];

/** Saltos de la cinta menores a esto (en segundos de música) no la hacen correr. */
const UMBRAL_SEGUNDOS = 1.5;
/**
 * Adelantar y retroceder, en fracciones de cinta por segundo: acelera y frena con la
 * misma fuerza y llega justo al punto. Recorrer todo el lado tarda menos de 1 segundo.
 */
const VELOCIDAD_MINIMA_BOBINADO = 0.05;
const VELOCIDAD_MAXIMA_BOBINADO = 2;
const ACELERACION_BOBINADO = 5;
/** Una tecla tarda esto en hundirse o subir, en segundos. */
const T_TECLA = 0.09;
/** Agujas de los medidores: el tiempo de un medidor de volumen clásico (99% en 300 ms). */
const TAU_AGUJA = 0.065;
/** Cambio de casete: expulsar, sacar, meter el otro y cerrar la puerta. */
const DURACION_CAMBIO = 1.8;
/** Si se piden casetes seguidos dentro de esta ventana, la animación se acelera. */
const VENTANA_PRISA_MS = 3000;
const PRISA_MAXIMA = 4;
/** En el cambio, el casete que sale se reemplaza por el nuevo aquí (fuera de la puerta). */
const MOMENTO_RELEVO = 0.45;
/** Hasta aquí se abre la puerta (y la tecla Expulsar sigue hundida). */
const PUERTA_ABIERTA = 0.25;
/** Desde aquí se cierra la puerta. */
const PUERTA_CERRANDO = 0.7;
/** Cuánto sale el casete con la puerta al abrirse (fracción de la salida completa). */
const SALTO_CASETE = 0.12;

export type Objetivo = Pedido & {
  formato: FormatoCasete;
  /** Duración del lado pedido, en segundos. */
  duracionLado: number;
  /** Duración de la cinta: la del lado más largo (los dos lados miden lo mismo). */
  duracionCinta: number;
  /** Nivel de cada canal según la envolvente (0 a 1), o null si no hay envolvente. */
  nivel: readonly [number, number] | null;
};

export type GeometriaCasete = { rollos: Record<FormatoCasete, Rollo> };

export type EstadoCasete = {
  /** Posición de la cinta: 0 = toda en el carrete izquierdo (ver cinta.ts). */
  x: number;
  /** Velocidad de la cinta al adelantar o retroceder (fracciones por segundo, con signo). */
  velocidad: number;
  /** Lado que suena: 0 = A, 1 = B (con auto-reverse, la cinta corre al revés). */
  lado: number;
  /** Duración de la cinta puesta, en segundos. */
  duracion: number;
  /** Ángulo de cada carrete, en grados. */
  carretes: { izquierdo: number; derecho: number };
  /** Lectura del contador mecánico (ver rodillos() en cinta.ts). */
  contador: number;
  /** Cuánto está hundida cada tecla, de 0 a 1. */
  teclas: Record<Tecla, number>;
  bobinado: 'adelantar' | 'retroceder' | null;
  /** Agujas de los medidores, de 0 (reposo) a 1 (tope). */
  agujas: [number, number];
  casete: {
    /** Casete que está en escena. */
    id: string | null;
    formato: FormatoCasete;
    /** Casete que debe quedar al final. */
    proximoId: string | null;
    proximoFormato: FormatoCasete;
    /** Avance del cambio de casete (0 a 1) o null si no hay cambio. */
    cambio: number | null;
    prisa: number;
    ultimoCambio: number;
  };
  /** Última espera del reproductor ya cumplida. */
  ultimaEspera: number;
  quieto: boolean;
};

const limitar = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const suavizar = (t: number) => t * t * (3 - 2 * t);

/**
 * Posiciones durante el cambio de casete, como en una casetera real:
 * la puerta se inclina hacia adelante y el casete sale un poco con ella · el casete
 * sale · entra el nuevo · la puerta se cierra.
 * puerta: 0 = cerrada, 1 = abierta. casete: 0 = en su sitio, 1 = fuera de escena.
 */
export function posicionesCambio(cambio: number | null) {
  if (cambio === null) return { puerta: 0, casete: 0 };
  const tramo = (a: number, b: number) =>
    suavizar(limitar((cambio - a) / (b - a), 0, 1));
  if (cambio < PUERTA_ABIERTA)
    return {
      puerta: tramo(0, PUERTA_ABIERTA),
      casete: SALTO_CASETE * tramo(0, PUERTA_ABIERTA),
    };
  if (cambio < MOMENTO_RELEVO)
    return {
      puerta: 1,
      casete:
        SALTO_CASETE +
        (1 - SALTO_CASETE) * tramo(PUERTA_ABIERTA, MOMENTO_RELEVO),
    };
  if (cambio < PUERTA_CERRANDO)
    return { puerta: 1, casete: 1 - tramo(MOMENTO_RELEVO, PUERTA_CERRANDO) };
  return { puerta: 1 - tramo(PUERTA_CERRANDO, 1), casete: 0 };
}

const sinTeclas = (): Record<Tecla, number> => ({
  expulsar: 0,
  retroceder: 0,
  reproducir: 0,
  adelantar: 0,
  detener: 0,
  pausa: 0,
});

/** Posición de la cinta que pide el reproductor. */
const destinoDe = (o: Objetivo) =>
  posicionEnCinta(
    o.lado,
    o.duracionCinta > 0
      ? (limitar(o.progreso, 0, 1) * o.duracionLado) / o.duracionCinta
      : 0,
  );

/** Teclas que deben estar hundidas en cada situación. */
function teclasPedidas(
  o: Objetivo,
  e: Pick<EstadoCasete, 'casete' | 'bobinado'>,
): Set<Tecla> {
  const { id, cambio } = e.casete;
  if (cambio !== null)
    return new Set(cambio < PUERTA_ABIERTA ? ['expulsar'] : []);
  if (id === null) return new Set();
  if (e.bobinado) return new Set([e.bobinado]);
  if (o.modo === 'sonando') return new Set(['reproducir']);
  if (o.modo === 'pausa') return new Set(['reproducir', 'pausa']);
  return new Set();
}

/** Estado "ya acomodado" para un objetivo: al abrir el reproductor y con "reducir movimiento". */
export function estadoInstantaneo(
  o: Objetivo,
  geo: GeometriaCasete,
  ahora: number,
): EstadoCasete {
  const x = o.soporteId ? destinoDe(o) : 0;
  const rollo = geo.rollos[o.formato];
  const casete = {
    id: o.soporteId,
    formato: o.formato,
    proximoId: o.soporteId,
    proximoFormato: o.formato,
    cambio: null,
    prisa: 1,
    ultimoCambio: -Infinity,
  };
  const teclas = sinTeclas();
  for (const t of teclasPedidas(o, { casete, bobinado: null })) teclas[t] = 1;
  void ahora;
  return {
    x,
    velocidad: 0,
    lado: o.lado,
    duracion: o.duracionCinta,
    carretes: { izquierdo: 0, derecho: 0 },
    contador: cuentaDelContador(x, o.duracionCinta, rollo),
    teclas,
    bobinado: null,
    agujas: [0, 0],
    casete,
    // Si el reproductor espera, el casete ya está en su punto: lo avisa en el primer fotograma.
    ultimaEspera: o.espera.pendiente ? o.espera.id - 1 : o.espera.id,
    quieto: false,
  };
}

export function avanzar(
  previo: EstadoCasete,
  o: Objetivo,
  dt: number,
  ahora: number,
  geo: GeometriaCasete,
): { estado: EstadoCasete; eventos: EventoTema[] } {
  const eventos: EventoTema[] = [];
  let { x, velocidad, lado, duracion, bobinado, ultimaEspera } = previo;
  let { id, formato, proximoId, proximoFormato, cambio, prisa, ultimoCambio } =
    previo.casete;
  let mismoCasete = true;

  // 1. Casete: ¿hay que cambiarlo?
  if (o.soporteId !== null && o.soporteId !== proximoId) {
    const seguidas = cambio !== null || ahora - ultimoCambio < VENTANA_PRISA_MS;
    prisa = seguidas ? Math.min(PRISA_MAXIMA, prisa * 1.8) : 1;
    proximoId = o.soporteId;
    proximoFormato = o.formato;
    ultimoCambio = ahora;
    if (id === null) cambio = MOMENTO_RELEVO;
    else if (cambio === null) cambio = 0;
  }
  if (cambio === null && ahora - ultimoCambio > VENTANA_PRISA_MS) prisa = 1;
  if (cambio !== null) {
    let siguiente = cambio + (dt * prisa) / DURACION_CAMBIO;
    // El relevo ocurre fuera de la puerta; si piden otro mientras entra, se cambia ahí mismo.
    const relevo =
      (cambio <= MOMENTO_RELEVO && siguiente >= MOMENTO_RELEVO) ||
      (cambio >= MOMENTO_RELEVO &&
        cambio < PUERTA_CERRANDO &&
        id !== proximoId);
    if (relevo && id !== proximoId) {
      id = proximoId;
      formato = proximoFormato;
      // El casete nuevo llega ya en el punto de su canción.
      x = destinoDe(o);
      lado = o.lado;
      duracion = o.duracionCinta;
      velocidad = 0;
      bobinado = null;
      mismoCasete = false;
    }
    if (siguiente >= 1) {
      siguiente = 1;
      cambio = id === proximoId ? null : 0;
      ultimoCambio = ahora;
    } else {
      cambio = siguiente;
    }
  }

  const rollo = geo.rollos[formato];
  const puesto = id !== null && id === o.soporteId && cambio === null;
  if (puesto) duracion = o.duracionCinta;
  const destino = destinoDe(o);
  const umbral = UMBRAL_SEGUNDOS / Math.max(duracion, 1);
  const xAntes = x;

  // 2. Cinta.
  if (!puesto) {
    bobinado = null;
    velocidad = 0;
  } else {
    if (lado !== o.lado) {
      // Auto-reverse: la flecha cambia de sentido y la cinta corre al revés.
      lado = o.lado;
      eventos.push({ tipo: 'sonido', sonido: 'tecla' });
    }
    const diferencia = destino - x;
    if (
      bobinado === null &&
      Math.abs(diferencia) > umbral &&
      o.modo !== 'detenido'
    ) {
      bobinado = diferencia > 0 ? 'adelantar' : 'retroceder';
    }
    if (bobinado !== null) {
      const sentido = bobinado === 'adelantar' ? 1 : -1;
      if (Math.sign(diferencia) !== sentido && Math.abs(diferencia) > umbral) {
        // Pidieron un punto del otro lado: se suelta una tecla y se hunde la otra.
        bobinado = diferencia > 0 ? 'adelantar' : 'retroceder';
        velocidad = 0;
      } else if (previo.teclas[bobinado] >= 0.9) {
        // La velocidad con la que aún alcanza a frenar antes del punto.
        const rapidez = limitar(
          Math.sqrt(2 * ACELERACION_BOBINADO * Math.abs(diferencia)),
          VELOCIDAD_MINIMA_BOBINADO,
          VELOCIDAD_MAXIMA_BOBINADO,
        );
        const cambioMaximo = ACELERACION_BOBINADO * dt;
        velocidad =
          sentido * Math.min(rapidez, Math.abs(velocidad) + cambioMaximo);
        const paso = velocidad * dt;
        if (Math.abs(paso) >= Math.abs(diferencia)) {
          x = destino;
          bobinado = null;
          velocidad = 0;
        } else {
          x += paso;
        }
      }
    } else {
      velocidad = 0;
      // La cinta sigue a la música (los saltos pequeños no la hacen correr).
      if (o.modo !== 'detenido') x = destino;
    }
  }
  x = limitar(x, 0, 1);

  // 3. Carretes y contador.
  const dx = mismoCasete ? x - xAntes : 0;
  const g = giro(dx, dt, duracion, rollo, xAntes);
  const carretes = {
    izquierdo: (previo.carretes.izquierdo + g.izquierdo) % 360,
    derecho: (previo.carretes.derecho + g.derecho) % 360,
  };
  const contador = cuentaDelContador(x, duracion, rollo);

  // 4. Teclas: se hunden y se quedan abajo; suben cuando ya no se piden.
  const pedidas = teclasPedidas(o, {
    casete: {
      id,
      formato,
      proximoId,
      proximoFormato,
      cambio,
      prisa,
      ultimoCambio,
    },
    bobinado,
  });
  const teclas = { ...previo.teclas };
  let teclasQuietas = true;
  for (const t of Object.keys(teclas) as Tecla[]) {
    const meta = pedidas.has(t) ? 1 : 0;
    const antes = teclas[t];
    const paso = (dt * prisa) / T_TECLA;
    teclas[t] =
      meta > antes
        ? Math.min(1, antes + paso)
        : meta < antes
          ? Math.max(0, antes - paso)
          : antes;
    if (antes === 0 && teclas[t] > 0)
      eventos.push({ tipo: 'sonido', sonido: 'tecla' });
    if (teclas[t] !== meta) teclasQuietas = false;
  }

  // 5. Listo para sonar: casete puesto, cinta en su punto y "reproducir" abajo.
  if (
    o.espera.pendiente &&
    o.espera.id !== ultimaEspera &&
    puesto &&
    bobinado === null &&
    o.modo === 'sonando' &&
    teclas.reproducir >= 0.95 &&
    Math.abs(destino - x) <= umbral
  ) {
    eventos.push({ tipo: 'listo', esperaId: o.espera.id });
    ultimaEspera = o.espera.id;
  }

  // 6. Medidores: solo se mueven con la música sonando de verdad.
  const suena =
    puesto && bobinado === null && o.modo === 'sonando' && !o.espera.pendiente;
  const meta = suena && o.nivel ? o.nivel : [0, 0];
  const k = 1 - Math.exp(-dt / TAU_AGUJA);
  const agujas = previo.agujas.map((a, i) => {
    const siguiente = a + ((meta[i] ?? 0) - a) * k;
    return Math.abs(siguiente) < 1e-4 && meta[i] === 0 ? 0 : siguiente;
  }) as [number, number];

  const quieto =
    x === xAntes &&
    cambio === null &&
    teclasQuietas &&
    agujas[0] === previo.agujas[0] &&
    agujas[1] === previo.agujas[1];

  return {
    estado: {
      x,
      velocidad,
      lado,
      duracion,
      carretes,
      contador,
      teclas,
      bobinado,
      agujas,
      casete: {
        id,
        formato,
        proximoId,
        proximoFormato,
        cambio,
        prisa,
        ultimoCambio,
      },
      ultimaEspera,
      quieto,
    },
    eventos,
  };
}
