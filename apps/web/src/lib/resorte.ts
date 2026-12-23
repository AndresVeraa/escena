/**
 * Resorte propio para las animaciones de la interfaz (docs/patrones-de-diseno.md, sección 6).
 *
 * Por qué no una librería: Motion escribe estilos en el HTML del servidor y la CSP estricta
 * los bloquea. Aquí el cálculo es puro (se prueba sin navegador) y quien lo usa aplica el
 * resultado solo con `transform` y `opacity` desde JavaScript (CSSOM), que la CSP permite.
 *
 * Física: un resorte con amortiguación (ley de Hooke). En cada paso,
 * aceleración = (−rigidez · distancia − amortiguación · velocidad) / masa.
 */

export type ConfigResorte = {
  /** Qué tan fuerte tira hacia el destino. Más alto: más rápido. */
  rigidez: number;
  /** Qué tanto frena. Con `2·√(rigidez·masa)` llega sin pasarse. */
  amortiguacion: number;
  masa?: number;
};

/** Resortes de Escena. */
export const RESORTES = {
  /** Botones, escalas pequeñas (el aparato al pausar). Un rebote apenas visible. */
  suave: { rigidez: 260, amortiguacion: 26 },
  /** La portada que viaja al reproductor grande: unos 350 ms, casi sin pasarse. */
  viaje: { rigidez: 340, amortiguacion: 34 },
  /** Hojas y barras que vuelven a su sitio después de arrastrarlas. */
  firme: { rigidez: 420, amortiguacion: 40 },
} as const satisfies Record<string, ConfigResorte>;

export type EstadoResorte = { valor: number; velocidad: number };

/** Paso interno fijo (s): estable aunque el navegador entregue fotogramas irregulares. */
const PASO = 1 / 240;
/** Con la pestaña oculta pueden pasar segundos entre fotogramas: no se simula más que esto. */
const DT_MAXIMO = 1 / 15;

/** Avanza el resorte `dt` segundos hacia `destino`. Puro: no cambia `estado`. */
export function pasoResorte(
  estado: EstadoResorte,
  destino: number,
  dt: number,
  config: ConfigResorte,
): EstadoResorte {
  const masa = config.masa ?? 1;
  let { valor, velocidad } = estado;
  let restante = Math.min(Math.max(dt, 0), DT_MAXIMO);
  while (restante > 0) {
    const h = Math.min(PASO, restante);
    const fuerza =
      -config.rigidez * (valor - destino) - config.amortiguacion * velocidad;
    // Euler semi-implícito: primero la velocidad, después la posición (no gana energía).
    velocidad += (fuerza / masa) * h;
    valor += velocidad * h;
    restante -= h;
  }
  return { valor, velocidad };
}

/**
 * ¿Ya llegó? `escala` es el tamaño del recorrido (1 para escalas y opacidad, píxeles para
 * desplazamientos): la tolerancia se ajusta a ella para que no se note el salto final.
 */
export function enReposo(
  estado: EstadoResorte,
  destino: number,
  escala = 1,
): boolean {
  const tolerancia = 0.001 * Math.max(escala, 1);
  return (
    Math.abs(estado.valor - destino) < tolerancia &&
    Math.abs(estado.velocidad) < tolerancia * 10
  );
}

export type AnimacionResorte = {
  /** Cambia el destino sin cortar el movimiento (conserva la velocidad). */
  hacia: (destino: number) => void;
  /** Detiene la animación donde va. */
  detener: () => void;
  /** Valor actual. */
  valor: () => number;
};

/**
 * Anima un número con resorte en cada fotograma. `alCambiar` recibe cada valor; ahí se
 * escribe el `transform`. `alTerminar` se llama al llegar (no al detenerla).
 */
export function animarResorte({
  desde,
  hasta,
  config = RESORTES.suave,
  velocidad = 0,
  escala = 1,
  alCambiar,
  alTerminar,
}: {
  desde: number;
  hasta: number;
  config?: ConfigResorte;
  velocidad?: number;
  escala?: number;
  alCambiar: (valor: number) => void;
  alTerminar?: () => void;
}): AnimacionResorte {
  let estado: EstadoResorte = { valor: desde, velocidad };
  let destino = hasta;
  let cuadro = 0;
  let anterior: number | null = null;

  const fotograma = (ahora: number) => {
    const dt = anterior === null ? 1 / 60 : (ahora - anterior) / 1000;
    anterior = ahora;
    estado = pasoResorte(estado, destino, dt, config);
    if (enReposo(estado, destino, escala)) {
      estado = { valor: destino, velocidad: 0 };
      cuadro = 0;
      alCambiar(destino);
      alTerminar?.();
      return;
    }
    alCambiar(estado.valor);
    cuadro = requestAnimationFrame(fotograma);
  };
  cuadro = requestAnimationFrame(fotograma);

  return {
    hacia(nuevo) {
      destino = nuevo;
      if (!cuadro) {
        anterior = null;
        cuadro = requestAnimationFrame(fotograma);
      }
    },
    detener() {
      cancelAnimationFrame(cuadro);
      cuadro = 0;
    },
    valor: () => estado.valor,
  };
}

/** Interpola entre dos números: `t` = 0 da `a` y `t` = 1 da `b` (sin recortar). */
export function mezclar(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** ¿La persona pidió reducir el movimiento? (falso en el servidor). */
export function reducirMovimiento(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
