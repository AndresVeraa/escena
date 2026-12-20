import type { SonidoTema } from './contrato';

type Lector = () => { volumen: number; silenciado: boolean };

/**
 * Sonidos de efecto de un tema (crujido, teclas, cinta corriendo). Respetan el
 * volumen y el silencio de la música, y se "desbloquean" en el primer toque
 * (Safari solo deja sonar audios que ya sonaron una vez dentro de un toque).
 */
export function crearSonidos(
  sonidos: Record<string, SonidoTema>,
  leerVolumen: Lector,
) {
  const elementos = new Map<string, HTMLAudioElement>();
  for (const [nombre, s] of Object.entries(sonidos)) {
    const el = new Audio(s.url);
    el.preload = 'auto';
    el.loop = Boolean(s.bucle);
    elementos.set(nombre, el);
  }
  const sonando = new Set<string>();

  const volumenDe = (nombre: string) => {
    const { volumen, silenciado } = leerVolumen();
    return silenciado ? 0 : (sonidos[nombre]?.volumen ?? 0) * volumen;
  };

  const desbloquear = () => {
    for (const el of elementos.values()) {
      el.muted = true;
      el.play()
        .then(() => el.pause())
        .catch(() => undefined)
        .finally(() => {
          el.muted = false;
        });
    }
  };
  document.addEventListener('pointerdown', desbloquear, {
    once: true,
    capture: true,
  });

  return {
    /** Un sonido corto, desde el principio. */
    tocar(nombre: string) {
      const el = elementos.get(nombre);
      const volumen = volumenDe(nombre);
      if (!el || volumen === 0) return;
      el.volume = volumen;
      el.currentTime = 0;
      el.play().catch(() => undefined);
    },
    /** Deja sonando solo los bucles indicados (los demás se detienen). */
    bucles(nombres: readonly string[]) {
      for (const nombre of sonando) {
        if (nombres.includes(nombre)) continue;
        elementos.get(nombre)?.pause();
        sonando.delete(nombre);
      }
      for (const nombre of nombres) {
        const el = elementos.get(nombre);
        const volumen = volumenDe(nombre);
        if (!el || sonando.has(nombre) || volumen === 0) continue;
        el.volume = volumen;
        el.currentTime = 0;
        el.play().catch(() => undefined);
        sonando.add(nombre);
      }
    },
    cerrar() {
      document.removeEventListener('pointerdown', desbloquear, {
        capture: true,
      });
      for (const el of elementos.values()) el.pause();
      sonando.clear();
    },
  };
}

export type Sonidos = ReturnType<typeof crearSonidos>;
