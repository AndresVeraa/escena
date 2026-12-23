/**
 * Tokens de diseño de Escena: estilo inmersivo, oscuro por defecto.
 * Fuente: diseno/tokens-de-diseno.md y diseno/correcciones-para-codigo.md.
 *
 * Este archivo es la única fuente de verdad. De aquí sale `dist/tokens.css`
 * (variables para Tailwind) y, más adelante, los estilos de la app móvil.
 * El modo claro queda para más adelante.
 */

/** Colores del estilo inmersivo. Los nombres son los que usan las clases de Tailwind (bg-fondo, text-accion…). */
export const colores = {
  /** Negro obsidiana: fondo de toda la app. */
  fondo: '#0B0D10',
  /** Tarjetas, botones secundarios y píldoras (sin blur). */
  superficie: 'rgba(255, 255, 255, 0.08)',
  /** Borde de las superficies. */
  borde: 'rgba(255, 255, 255, 0.14)',
  /** Fondo de campos de texto y buscador. */
  campo: '#14171C',
  texto: '#FAF8F5',
  'texto-secundario': '#B5B0A8',
  /** Acción principal: Escuchar, Fundador, pestaña activa. Siempre con texto `sobre-accion`. */
  accion: '#F2B705',
  'sobre-accion': '#121212',
  /** Corazones y puntos de notificación. */
  reaccion: '#FF5A5F',
  /** Texto de error sobre fondo oscuro (4,5:1 o más). */
  error: '#FF6B6B',
  /** Variación positiva en estadísticas (+18%). */
  exito: '#4ADE80',
  /** Insignia "Sin pérdida". Siempre con texto `sobre-hifi`. */
  hifi: '#7DD3FC',
  'sobre-hifi': '#0B0D10',
  /** Colores de marca, para el logo y detalles puntuales. */
  'marca-negro': '#121212',
  'marca-rojo': '#D92323',
  'marca-amarillo': '#F2B705',
  'marca-blanco': '#FAF8F5',
  'marca-celeste': '#EBF3F5',
} as const;

export type NombreColor = keyof typeof colores;

/** Degradado del artista por defecto (el real se extrae de su portada). */
export const degradadoArtista = {
  primario: '#0F3A42',
  secundario: '#9E4718',
} as const;

/** Velo oscuro detrás de todo texto sobre foto o degradado (al menos 50%). */
export const velo =
  'linear-gradient(to bottom, rgba(11, 13, 16, 0.5), #0B0D10)';

/**
 * Escala tipográfica marcada (docs/patrones-de-diseno.md, sección 6):
 * 12 · 14 · 16 · 20 · 28 · 40 · 56, y 72 · 96 solo para el nombre del artista en computador.
 * Los títulos van en Space Grotesk 700 con las letras un poco más juntas (`espaciado`).
 * `familia` apunta a una de las tres fuentes.
 */
export const tipografia = {
  /** 96 px: nombre del artista en computador grande. */
  'nombre-xl': {
    familia: 'display',
    tamano: '6rem',
    interlineado: '0.95',
    peso: '700',
    espaciado: '-0.035em',
  },
  /** 72 px: nombre del artista en computador. */
  nombre: {
    familia: 'display',
    tamano: '4.5rem',
    interlineado: '0.95',
    peso: '700',
    espaciado: '-0.03em',
  },
  /** 56 px: nombre del artista en tableta, titulares de portada. */
  display: {
    familia: 'display',
    tamano: '3.5rem',
    interlineado: '1',
    peso: '700',
    espaciado: '-0.025em',
  },
  /** 40 px: título de página; nombre del artista en celular. */
  h1: {
    familia: 'display',
    tamano: '2.5rem',
    interlineado: '1.05',
    peso: '700',
    espaciado: '-0.02em',
  },
  /** 28 px: título de sección grande, título de la canción en el reproductor. */
  h2: {
    familia: 'display',
    tamano: '1.75rem',
    interlineado: '1.15',
    peso: '700',
    espaciado: '-0.015em',
  },
  /** 20 px: título de sección y de tarjeta. */
  h3: {
    familia: 'display',
    tamano: '1.25rem',
    interlineado: '1.25',
    peso: '700',
    espaciado: '-0.01em',
  },
  /** Texto de lectura: nunca menos de 16 px. */
  cuerpo: { familia: 'sans', tamano: '1rem', interlineado: '1.5', peso: '400' },
  boton: { familia: 'sans', tamano: '1rem', interlineado: '1', peso: '600' },
  leyenda: {
    familia: 'sans',
    tamano: '0.875rem',
    interlineado: '1.4',
    peso: '500',
  },
  /** Solo insignias cortas y metadatos; nunca información necesaria para actuar. */
  micro: {
    familia: 'sans',
    tamano: '0.75rem',
    interlineado: '1.2',
    peso: '600',
  },
  /** Caveat: solo notas cortas del artista o detalles decorativos. */
  acento: {
    familia: 'acento',
    tamano: '1.25rem',
    interlineado: '1.2',
    peso: '600',
  },
} as const;

/**
 * Espaciados. Coinciden con la escala por defecto de Tailwind (1 unidad = 4 px),
 * así que `p-1`=4, `p-2`=8, `p-3`=12, `p-4`=16, `p-6`=24, `p-8`=32 y `p-12`=48.
 */
export const espacios = {
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  6: '24px',
  8: '32px',
  12: '48px',
} as const;

export const radios = {
  /** Etiquetas, campos de texto, portadas pequeñas. */
  sm: '8px',
  /** Botones secundarios, tarjetas internas. */
  md: '12px',
  /** Tarjetas de publicación, modales. */
  lg: '16px',
  /** Hojas inferiores. */
  xl: '24px',
  /** Botón principal, píldoras, avatares y vinilo: se usa `rounded-full`. */
} as const;

export const sombras = {
  sm: '0 1px 2px rgba(0, 0, 0, 0.35)',
  md: '0 6px 18px rgba(0, 0, 0, 0.45)',
  reproductor: '0 -4px 24px rgba(0, 0, 0, 0.55)',
} as const;

/** Foco visible para teclado, en modo oscuro. */
export const anilloFoco = '0 0 0 3px #FAF8F5, 0 0 0 5px #F2B705';

export const movimiento = {
  rapido: '200ms',
  base: '300ms',
  lento: '350ms',
  /** Fundido simple cuando la persona pide reducir el movimiento. */
  reducido: '150ms',
  curva: 'cubic-bezier(0.2, 0, 0, 1)',
} as const;

/** Medidas de interacción. */
export const medidas = {
  botonPrincipal: '52px',
  botonSecundario: '48px',
  campo: '48px',
  areaTactil: '44px',
  barraReproductor: '72px',
  barraNavegacion: '64px',
} as const;

/** Puntos de quiebre (mobile first). Coinciden con `md` y `xl` de Tailwind. */
export const puntosDeQuiebre = {
  tableta: '768px',
  escritorio: '1280px',
} as const;
