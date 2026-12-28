/** Botón de solo ícono (siempre con aria-label): 44 × 44 px. */
export const CLASE_BOTON_ICONO =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color,scale,color] duration-200 hover:bg-texto/10 active:scale-90';

/** Filtros y pestañas en píldora. La activa lleva aria-pressed o aria-current. */
export const CLASE_CHIP =
  'inline-flex min-h-11 shrink-0 items-center rounded-full bg-superficie px-4 font-semibold transition-colors duration-200 hover:bg-texto/14 aria-pressed:bg-texto aria-pressed:text-fondo aria-[current=page]:bg-texto aria-[current=page]:text-fondo';

/** Enlace con la forma del botón principal. */
export const CLASE_ENLACE_PRINCIPAL =
  'inline-flex h-[52px] items-center justify-center gap-2 rounded-full bg-accion px-6 text-boton text-sobre-accion transition-[filter] duration-200 hover:brightness-110';

/** Enlace con la forma del botón suave. */
export const CLASE_ENLACE_SUAVE =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-superficie px-5 text-boton transition-[background-color,scale] duration-200 hover:bg-texto/14 active:scale-[0.97]';
