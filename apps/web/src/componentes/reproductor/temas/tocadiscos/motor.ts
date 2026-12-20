import type { GeometriaTocadiscos } from './geometria';

/**
 * Motor físico del tocadiscos. No dibuja nada: recibe el estado actual, el objetivo
 * que pide el reproductor y el tiempo transcurrido, y devuelve el estado siguiente.
 * Nunca encola animaciones: en cada fotograma se dirige al objetivo desde donde está,
 * así que cualquier cambio a mitad de camino (pausa, salto, otra canción) se resuelve solo.
 */

/** 33⅓ vueltas por minuto, en vueltas por segundo. */
export const VUELTAS_POR_SEGUNDO = 100 / 3 / 60;
/** El plato llega al 95% de su velocidad en ~1 s y frena en ~2 s. */
const TAU_ARRANQUE = 0.35;
const TAU_FRENADO = 0.6;
/** Tras 2 minutos en pausa, el plato frena (decisión del 20 de diciembre de 2026). */
export const PAUSA_MAXIMA_MS = 120_000;
/** Tiempos del brazo, en segundos (se acortan con prisa). */
const T_SUBIR = 0.25;
const T_BAJAR = 0.35;
const VELOCIDAD_MAXIMA_BRAZO = 60; // grados por segundo
const VELOCIDAD_MINIMA_BRAZO = 6;
const RIGIDEZ_BRAZO = 5;
/** Diferencias menores a esta (en grados) son el avance normal de la canción: la aguja sigue el surco. */
const UMBRAL_SEGUIMIENTO = 0.8;
/** Cambio de disco entre canciones: funda entra, disco sale, entra el otro… */
const DURACION_CAMBIO = 1;
/** Entre canciones, el brazo espera levantado este tanto (en grados) por fuera del disco. */
const MARGEN_FUERA_DEL_DISCO = 1.5;
/** Si se piden canciones seguidas dentro de esta ventana, la animación se acelera. */
const VENTANA_PRISA_MS = 3000;
const PRISA_MAXIMA = 4;

export type ModoTocadiscos = 'sonando' | 'pausa' | 'detenido';

/** Lo que el reproductor quiere que pase. */
export type Objetivo = {
  /** "sonando": la persona quiere escuchar (aunque el audio aún espere a la aguja). */
  modo: ModoTocadiscos;
  /** Canción que debe estar en el plato. */
  discoId: string | null;
  /** Avance de la canción, de 0 a 1. */
  progreso: number;
  /** Momento de la pausa (reloj de pared, ms). */
  pausadoDesde: number | null;
  /** El reproductor espera a que la aguja toque el disco para sonar. */
  aterrizaje: { id: number; pendiente: boolean };
  /** Ángulo del brazo mientras la persona lo arrastra; null si no lo está arrastrando. */
  arrastre: number | null;
};

export type EstadoTocadiscos = {
  /** Velocidad del plato, en vueltas por segundo. */
  velocidad: number;
  anguloPlato: number;
  /** El disco gira con el plato, salvo cuando entra o sale de la funda. */
  anguloDisco: number;
  /** Elevación: 0 = apoyado (en el disco o en su soporte), 1 = levantado. */
  brazo: { angulo: number; elevacion: number; ciclo: boolean };
  disco: {
    /** Canción del disco que está en escena. */
    id: string | null;
    /** Canción que debe quedar al final. */
    proximoId: string | null;
    /** Avance del cambio de disco (0 a 1) o null si no hay cambio. */
    cambio: number | null;
    prisa: number;
    ultimoCambio: number;
  };
  /** Último pedido de aterrizaje ya revisado y último ya cumplido. */
  cicloPara: number;
  ultimoAterrizaje: number;
  /** Nada se movió en este fotograma. */
  quieto: boolean;
};

/** La aguja tocó el disco. Si `aterrizajeId` no es null, el reproductor puede empezar a sonar. */
export type EventoTocadiscos = {
  tipo: 'aguja-abajo';
  aterrizajeId: number | null;
};

const limitar = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const suavizar = (t: number) => t * t * (3 - 2 * t);

/**
 * Posiciones durante el cambio de disco, en seis tramos iguales:
 * la funda entra · el disco entra en la funda · la funda sale con él ·
 * la funda nueva entra con su disco · el disco sale al plato · la funda se va.
 * funda: 0 = junto al plato, 1 = fuera de escena. disco: 0 = en el plato, 1 = dentro de la funda.
 */
export function posicionesCambio(cambio: number | null) {
  if (cambio === null) return { funda: 1, disco: 0, fundaVisible: false };
  const tramo = (a: number, b: number) =>
    suavizar(limitar((cambio - a) / (b - a), 0, 1));
  const s = 1 / 6;
  if (cambio < s)
    return { funda: 1 - tramo(0, s), disco: 0, fundaVisible: true };
  if (cambio < 2 * s)
    return { funda: 0, disco: tramo(s, 2 * s), fundaVisible: true };
  if (cambio < 3 * s)
    return { funda: tramo(2 * s, 3 * s), disco: 1, fundaVisible: true };
  if (cambio < 4 * s)
    return { funda: 1 - tramo(3 * s, 4 * s), disco: 1, fundaVisible: true };
  if (cambio < 5 * s)
    return { funda: 0, disco: 1 - tramo(4 * s, 5 * s), fundaVisible: true };
  return { funda: tramo(5 * s, 1), disco: 0, fundaVisible: true };
}

const enPausaLarga = (o: Objetivo, ahora: number) =>
  o.modo === 'pausa' &&
  o.pausadoDesde !== null &&
  ahora - o.pausadoDesde > PAUSA_MAXIMA_MS;

/**
 * Estado "ya acomodado" para un objetivo: al abrir el reproductor, y siempre con
 * "reducir movimiento" (sin animación).
 */
export function estadoInstantaneo(
  o: Objetivo,
  geo: GeometriaTocadiscos,
  ahora: number,
): EstadoTocadiscos {
  const girando =
    o.modo === 'sonando' || (o.modo === 'pausa' && !enPausaLarga(o, ahora));
  const enSurco = o.discoId !== null && o.modo !== 'detenido';
  const pendiente = o.aterrizaje.pendiente;
  return {
    velocidad: girando ? VUELTAS_POR_SEGUNDO : 0,
    anguloPlato: 0,
    anguloDisco: 0,
    brazo: {
      angulo: enSurco ? geo.anguloParaProgreso(o.progreso) : 0,
      // Si el reproductor espera la aguja, queda levantada para bajar enseguida.
      elevacion:
        o.modo === 'pausa' || (o.modo === 'sonando' && pendiente) ? 1 : 0,
      ciclo: false,
    },
    disco: {
      id: o.discoId,
      proximoId: o.discoId,
      cambio: null,
      prisa: 1,
      ultimoCambio: -Infinity,
    },
    cicloPara: o.aterrizaje.id,
    ultimoAterrizaje: pendiente ? o.aterrizaje.id - 1 : o.aterrizaje.id,
    quieto: false,
  };
}

export function avanzar(
  previo: EstadoTocadiscos,
  o: Objetivo,
  dt: number,
  ahora: number,
  geo: GeometriaTocadiscos,
): { estado: EstadoTocadiscos; eventos: EventoTocadiscos[] } {
  const eventos: EventoTocadiscos[] = [];

  // 1. Disco: ¿hay que cambiarlo?
  let { id, proximoId, cambio, prisa, ultimoCambio } = previo.disco;
  if (o.discoId !== null && o.discoId !== proximoId) {
    const seguidas = cambio !== null || ahora - ultimoCambio < VENTANA_PRISA_MS;
    prisa = seguidas ? Math.min(PRISA_MAXIMA, prisa * 1.8) : 1;
    proximoId = o.discoId;
    ultimoCambio = ahora;
    if (id === null) {
      // No había disco: solo entra el nuevo desde su funda.
      id = proximoId;
      cambio = 3 / 6;
    } else if (cambio === null) {
      cambio = 0;
    }
  }
  if (cambio === null && ahora - ultimoCambio > VENTANA_PRISA_MS) prisa = 1;

  if (cambio !== null) {
    // El disco no sale del plato mientras la aguja esté encima.
    const brazoFuera = !geo.sobreElDisco(previo.brazo.angulo);
    let siguiente = cambio + (dt * prisa) / DURACION_CAMBIO;
    if (cambio <= 1 / 6 && siguiente > 1 / 6 && !brazoFuera) siguiente = 1 / 6;
    if (cambio < 3 / 6 && siguiente >= 3 / 6) id = proximoId;
    // Si piden otra canción mientras el disco nuevo aún está en su funda, se cambia ahí mismo.
    if (siguiente >= 3 / 6 && siguiente < 4 / 6) id = proximoId;
    if (siguiente >= 1) {
      cambio = id === proximoId ? null : 0;
      ultimoCambio = ahora;
    } else {
      cambio = siguiente;
    }
  }

  // 2. Plato: acelera y frena con inercia.
  const cambiando = cambio !== null;
  const debeGirar =
    o.modo === 'sonando' ||
    (o.modo === 'pausa' && !enPausaLarga(o, ahora)) ||
    (cambiando && o.modo !== 'detenido');
  const velocidadObjetivo = debeGirar ? VUELTAS_POR_SEGUNDO : 0;
  const tau = velocidadObjetivo > previo.velocidad ? TAU_ARRANQUE : TAU_FRENADO;
  let velocidad =
    previo.velocidad +
    (velocidadObjetivo - previo.velocidad) * (1 - Math.exp(-dt / tau));
  // Por debajo de ~0,6 rpm se considera detenido (el frenado dura ~2,4 s).
  if (velocidadObjetivo === 0 && velocidad < 0.01) velocidad = 0;
  if (velocidadObjetivo > 0 && Math.abs(velocidadObjetivo - velocidad) < 1e-4)
    velocidad = velocidadObjetivo;
  const giro = velocidad * 360 * dt;
  const anguloPlato = (previo.anguloPlato + giro) % 360;
  const discoEnPlato = posicionesCambio(cambio).disco === 0;
  const anguloDisco = discoEnPlato
    ? (previo.anguloDisco + giro) % 360
    : previo.anguloDisco;

  // 3. Brazo.
  // El disco ya está en el plato (aunque la funda vacía aún esté saliendo): el brazo puede volver.
  const discoListo =
    id !== null && id === o.discoId && (cambio === null || cambio >= 5 / 6);
  const destino =
    o.modo === 'detenido' || id === null
      ? // Fin de la cola (o sin disco): el brazo vuelve a su soporte.
        { angulo: 0, apoyar: true }
      : !discoListo
        ? // Cambio de canción: espera levantado justo por fuera del disco, para volver rápido.
          // Si ya estaba más afuera (en su soporte), no se mueve hacia el disco.
          {
            angulo: Math.min(
              Math.max(0, previo.brazo.angulo),
              geo.anguloBordeDisco - MARGEN_FUERA_DEL_DISCO,
            ),
            apoyar: previo.brazo.elevacion === 0 && previo.brazo.angulo <= 0,
          }
        : {
            angulo: geo.anguloParaProgreso(o.progreso),
            // Como una persona: baja la aguja cuando el plato ya va a su velocidad.
            apoyar:
              o.modo === 'sonando' && velocidad >= 0.95 * VUELTAS_POR_SEGUNDO,
          };

  let { angulo, elevacion, ciclo } = previo.brazo;
  let { cicloPara, ultimoAterrizaje } = previo;
  // Si el reproductor pide aterrizar y la aguja ya está apoyada (un salto corto),
  // hay que levantarla y volver a bajarla.
  if (o.aterrizaje.pendiente && o.aterrizaje.id !== cicloPara) {
    cicloPara = o.aterrizaje.id;
    if (elevacion === 0 && geo.sobreElDisco(angulo)) ciclo = true;
  }

  const ritmo = prisa;
  const subir = (e: number) => Math.min(1, e + (dt * ritmo) / T_SUBIR);
  const bajar = (e: number) => Math.max(0, e - (dt * ritmo) / T_BAJAR);
  const diferencia = destino.angulo - angulo;

  if (o.arrastre !== null) {
    angulo = o.arrastre;
    elevacion = subir(elevacion);
  } else if (
    elevacion === 0 &&
    geo.sobreElDisco(angulo) &&
    Math.abs(diferencia) < UMBRAL_SEGUIMIENTO &&
    !ciclo
  ) {
    // La aguja sigue el surco.
    angulo = destino.angulo;
    if (!destino.apoyar) elevacion = subir(elevacion);
  } else if (ciclo || Math.abs(diferencia) > 0.05) {
    // Para moverse, primero se levanta.
    if (elevacion < 1) {
      elevacion = subir(elevacion);
      if (elevacion >= 1) ciclo = false;
    } else {
      ciclo = false;
      const rapidez = limitar(
        Math.abs(diferencia) * RIGIDEZ_BRAZO,
        VELOCIDAD_MINIMA_BRAZO,
        VELOCIDAD_MAXIMA_BRAZO,
      );
      const paso = Math.sign(diferencia) * rapidez * ritmo * dt;
      angulo =
        Math.abs(paso) >= Math.abs(diferencia) ? destino.angulo : angulo + paso;
    }
  } else {
    angulo = destino.angulo;
    if (destino.apoyar) {
      const antes = elevacion;
      elevacion = bajar(elevacion);
      if (antes > 0 && elevacion === 0 && geo.sobreElDisco(angulo)) {
        const pendiente =
          o.aterrizaje.pendiente && o.aterrizaje.id !== ultimoAterrizaje;
        eventos.push({
          tipo: 'aguja-abajo',
          aterrizajeId: pendiente ? o.aterrizaje.id : null,
        });
        if (pendiente) ultimoAterrizaje = o.aterrizaje.id;
      }
    } else {
      elevacion = subir(elevacion);
    }
  }

  const quieto =
    velocidad === 0 &&
    cambio === null &&
    o.arrastre === null &&
    angulo === previo.brazo.angulo &&
    elevacion === previo.brazo.elevacion;

  return {
    estado: {
      velocidad,
      anguloPlato,
      anguloDisco,
      brazo: { angulo, elevacion, ciclo },
      disco: { id, proximoId, cambio, prisa, ultimoCambio },
      cicloPara,
      ultimoAterrizaje,
      quieto,
    },
    eventos,
  };
}
