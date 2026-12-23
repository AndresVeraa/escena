import { artistaPublicoSchema, type ArtistaPublico } from '@escena/tipos';

/**
 * Artista ficticio del prototipo (docs/decisiones.md). La interfaz lo marca siempre
 * como "Artista de ejemplo". El audio lo sintetiza apps/web/scripts/generar-audio-demo.mjs.
 * Se reemplaza cuando haya permiso escrito de un artista real de Cúcuta.
 */

/** Ilustraciones abstractas hechas por nosotros: no hay material ajeno. */
const ILUSTRACIONES = {
  encabezado: '/demo/foto-artista.svg',
  portadaEntreRios: '/demo/portada-entre-rios.svg',
  colores: { primario: '#0F3A42', secundario: '#9E4718' },
} as const;

/**
 * Fotos de ejemplo (diseno/fotos-ejemplo/LEEME.md): escenas sin personas. Se generan con
 * `pnpm --filter @escena/web fotos:ejemplo`. Los colores son los que sugiere el script a
 * partir de la portada: el azul del cielo al anochecer y el ámbar del atardecer.
 */
const FOTOS_REALES = {
  encabezado: '/demo/encabezado.webp',
  portadaEntreRios: '/demo/portada-entre-rios.webp',
  colores: { primario: '#345061', secundario: '#9B663D' },
} as const;

/** Lo que usa hoy el artista de ejemplo (ILUSTRACIONES o FOTOS_REALES). */
const FOTOS_EJEMPLO: typeof ILUSTRACIONES | typeof FOTOS_REALES = FOTOS_REALES;

const artistaDeEjemplo: ArtistaPublico = {
  slug: 'artista-de-ejemplo',
  nombre: 'Artista de ejemplo',
  ciudad: 'Cúcuta',
  generos: ['Fusión', 'Bolero'],
  biografiaCorta:
    'Un perfil ficticio para mostrar cómo se verá tu página en Escena.',
  biografia:
    'Este es un artista de ejemplo: no existe. Lo usamos para mostrar cómo se ve un perfil en Escena mientras llegan los artistas fundadores de Cúcuta y Norte de Santander.\n\nLas canciones son piezas cortas creadas por computador solo para esta demostración, y las imágenes son solo de muestra. Cuando un artista real se une, aquí van su biografía, su música y la historia detrás de cada canción.',
  fundador: true,
  esEjemplo: true,
  fotoUrl: FOTOS_EJEMPLO.encabezado,
  colores: FOTOS_EJEMPLO.colores,
  // Enlaces a la página principal de cada plataforma: el artista de ejemplo no tiene perfiles reales.
  enlaces: [
    { plataforma: 'spotify', url: 'https://open.spotify.com' },
    { plataforma: 'youtube', url: 'https://www.youtube.com' },
    { plataforma: 'apple-music', url: 'https://music.apple.com' },
    { plataforma: 'soundcloud', url: 'https://soundcloud.com' },
  ],
  botonDinamico: { tipo: 'compartir' },
  tema: 'tocadiscos',
  lanzamientos: [
    {
      id: 'entre-rios',
      titulo: 'Entre ríos',
      tipo: 'ep',
      fecha: '2026-12-01',
      portadaUrl: FOTOS_EJEMPLO.portadaEntreRios,
      canciones: [
        {
          id: 'atardecer-en-el-zulia',
          titulo: 'Atardecer en el Zulia',
          duracionSegundos: 44,
          audioUrl: '/demo/atardecer-en-el-zulia.wav',
          envolventeUrl: '/demo/envolventes/atardecer-en-el-zulia.json',
          historia:
            'Así se vería la historia de una canción. El artista cuenta dónde nació, qué estaba viviendo y a quién se la dedicó. Por ejemplo: «La escribí una tarde de calor, mirando el río desde el puente. Quería que sonara como el final de un día largo.»',
          explicito: false,
        },
        {
          id: 'calle-diez',
          titulo: 'Calle Diez',
          duracionSegundos: 45,
          audioUrl: '/demo/calle-diez.wav',
          envolventeUrl: '/demo/envolventes/calle-diez.json',
          historia:
            'Aquí el artista puede contar cómo se grabó: en qué estudio, con quién tocó y qué salió mal antes de que saliera bien.',
          explicito: false,
        },
        {
          id: 'brisa-del-pamplonita',
          titulo: 'Brisa del Pamplonita',
          duracionSegundos: 38,
          audioUrl: '/demo/brisa-del-pamplonita.wav',
          envolventeUrl: '/demo/envolventes/brisa-del-pamplonita.json',
          historia: null,
          explicito: false,
        },
      ],
    },
  ],
  fechas: [
    {
      id: 'concierto-de-ejemplo',
      fecha: '2027-01-30T20:00:00-05:00',
      lugar: 'Concierto de ejemplo',
      ciudad: 'Cúcuta',
      boletasUrl: null,
    },
  ],
};

/** Se valida al cargar: si los datos de ejemplo no cumplen el esquema, la API no arranca. */
export const ARTISTAS_DE_EJEMPLO: readonly ArtistaPublico[] = [
  artistaPublicoSchema.parse(artistaDeEjemplo),
];
