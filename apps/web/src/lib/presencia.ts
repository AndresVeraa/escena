/** Sin tocar nada durante este tiempo, la página deja de pedir novedades. */
export const AUSENCIA_MS = 5 * 60_000;

const SENALES = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;

/**
 * Repite `tarea` mientras haya alguien frente a la pantalla: ni con la pestaña oculta, ni
 * si lleva cinco minutos sin tocar nada. Una pestaña olvidada no mantiene despierta la
 * base. Al volver, se pone al día de inmediato. Devuelve cómo pararlo.
 */
export function cadaMientrasHayAlguien(
  cadaMs: number,
  tarea: () => void,
): () => void {
  let ultima = Date.now();
  const ausente = () => Date.now() - ultima > AUSENCIA_MS;
  const presente = () => {
    const volvio = ausente();
    ultima = Date.now();
    if (volvio && !document.hidden) tarea();
  };
  const alCambiarPestana = () => {
    if (!document.hidden) presente();
  };
  const reloj = setInterval(() => {
    if (!document.hidden && !ausente()) tarea();
  }, cadaMs);
  for (const s of SENALES)
    window.addEventListener(s, presente, { passive: true, capture: true });
  document.addEventListener('visibilitychange', alCambiarPestana);
  return () => {
    clearInterval(reloj);
    for (const s of SENALES)
      window.removeEventListener(s, presente, { capture: true });
    document.removeEventListener('visibilitychange', alCambiarPestana);
  };
}
