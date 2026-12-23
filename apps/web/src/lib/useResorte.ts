'use client';

import { useEffect, useRef } from 'react';
import {
  animarResorte,
  reducirMovimiento,
  RESORTES,
  type AnimacionResorte,
  type ConfigResorte,
} from './resorte';

/**
 * Lleva un elemento hacia `destino` con resorte cada vez que `destino` cambia.
 * `aplicar` escribe el valor en el elemento (solo `transform` u `opacity`, por CSSOM:
 * así no hay estilos en el HTML y la CSP estricta no bloquea nada).
 *
 * La primera vez se aplica sin animar. Con "reducir movimiento" se salta al destino;
 * el fundido de 150 ms lo pone la regla global de CSS si el elemento tiene transición.
 */
export function useResorte<T extends HTMLElement>(
  destino: number,
  aplicar: (elemento: T, valor: number) => void,
  config: ConfigResorte = RESORTES.suave,
) {
  const ref = useRef<T>(null);
  const animacion = useRef<AnimacionResorte | null>(null);
  const valor = useRef<number | null>(null);
  // La función más reciente, sin reiniciar la animación cuando cambia.
  const aplicarActual = useRef(aplicar);
  useEffect(() => {
    aplicarActual.current = aplicar;
  });

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    if (valor.current === null || reducirMovimiento()) {
      animacion.current?.detener();
      animacion.current = null;
      valor.current = destino;
      aplicarActual.current(elemento, destino);
      return;
    }
    if (animacion.current) {
      animacion.current.hacia(destino);
      return;
    }
    animacion.current = animarResorte({
      desde: valor.current,
      hasta: destino,
      config,
      alCambiar: (v) => {
        valor.current = v;
        aplicarActual.current(elemento, v);
      },
      alTerminar: () => {
        animacion.current = null;
      },
    });
  }, [destino, config]);

  useEffect(() => () => animacion.current?.detener(), []);

  return ref;
}
