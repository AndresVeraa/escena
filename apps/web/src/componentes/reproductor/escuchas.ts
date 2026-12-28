/** Una escucha cuenta a los 30 segundos de sonido, o a la mitad si la canción es corta. */
export const segundosParaContar = (duracion: number): number =>
  Math.min(30, duracion / 2);

/**
 * Suma solo lo que sonó de verdad: si la persona salta en la canción, el salto no cuenta.
 * `avanzar` devuelve true una única vez, cuando ya se completó la escucha.
 */
export function crearContadorEscucha() {
  let ultimo = 0;
  let sonado = 0;
  let contada = false;
  return {
    reiniciar(desde: number) {
      ultimo = desde;
      sonado = 0;
      contada = false;
    },
    avanzar(tiempo: number, duracion: number): boolean {
      const paso = tiempo - ultimo;
      ultimo = tiempo;
      // Los avisos del navegador llegan varias veces por segundo.
      if (paso > 0 && paso < 2) sonado += paso;
      if (contada || duracion <= 0 || sonado < segundosParaContar(duracion))
        return false;
      contada = true;
      return true;
    },
  };
}
