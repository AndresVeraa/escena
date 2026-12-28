import type {
  ArtistaPublico,
  TipoCredito,
  TipoLanzamiento,
} from '@escena/tipos';

/**
 * Artistas ficticios (docs/decisiones.md): la interfaz los marca siempre como "Artista
 * de ejemplo". El audio lo sintetiza apps/web/scripts/generar-audio-ejemplo.mjs y las
 * fotos son escenas sin personas (diseno/fotos-ejemplo/LEEME.md).
 * Se reemplazan cuando haya permiso escrito de artistas reales.
 */

export type CancionEjemplo = {
  /** Nombre en la dirección y del archivo de audio. */
  slug: string;
  titulo: string;
  historia?: string;
  explicito?: boolean;
  /** ¿Hay también un archivo FLAC? */
  sinPerdida?: boolean;
  creditos?: {
    tipo: TipoCredito;
    nombre: string;
    /** Perfil acreditado. */
    artista?: string;
    pendiente?: boolean;
  }[];
};

export type PublicacionEjemplo = {
  /** Hace cuántas horas se publicó. */
  hace: number;
  texto: string;
  foto?: { url: string; descripcion: string };
  /** Canción propia adjunta. */
  cancion?: string;
  /** Audio propio: título de la nota de voz. */
  nota?: string;
  exclusiva?: boolean;
  explicita?: boolean;
  /** Quién reaccionó y qué se comentó (personas de prueba). */
  reacciones?: string[];
  comentarios?: {
    de: string;
    texto: string;
    respuestas?: { de: string; texto: string }[];
  }[];
};

export type ArtistaEjemplo = Omit<
  ArtistaPublico,
  | 'id'
  | 'esEjemplo'
  | 'lanzamientos'
  | 'fechas'
  | 'roles'
  | 'recibeFechas'
  | 'sinVerificar'
> & {
  roles?: ArtistaPublico['roles'];
  recibeFechas?: boolean;
  /** Persona de prueba que maneja el perfil. */
  cuenta?: string;
  lanzamientos: {
    slug: string;
    titulo: string;
    tipo: TipoLanzamiento;
    /** Hace cuántos días salió. */
    hace: number;
    portadaUrl: string;
    canciones: CancionEjemplo[];
  }[];
  /** En cuántos días es cada concierto. */
  fechas: { slug: string; en: number; lugar: string; ciudad: string }[];
  publicaciones: PublicacionEjemplo[];
};

// Enlaces a la página principal de cada plataforma: no hay perfiles reales.
const ENLACES: ArtistaPublico['enlaces'] = [
  { plataforma: 'spotify', url: 'https://open.spotify.com' },
  { plataforma: 'youtube', url: 'https://www.youtube.com' },
  { plataforma: 'apple-music', url: 'https://music.apple.com' },
  { plataforma: 'soundcloud', url: 'https://soundcloud.com' },
];
const NO_EXISTE =
  'Este es un artista de ejemplo: no existe. Lo usamos para mostrar cómo se ve Escena mientras llegan los artistas de Cúcuta y Norte de Santander. Su música son piezas cortas creadas por computador y sus fotos son solo de muestra.';

export const ARTISTAS_DE_EJEMPLO: readonly ArtistaEjemplo[] = [
  {
    slug: 'artista-de-ejemplo',
    nombre: 'Artista de ejemplo',
    ciudad: 'Cúcuta',
    generos: ['Fusión', 'Bolero'],
    biografiaCorta:
      'Un perfil ficticio para mostrar cómo se verá tu página en Escena.',
    biografia: `${NO_EXISTE}\n\nCuando un artista real se une, aquí van su biografía, su música y la historia detrás de cada canción.`,
    fundador: true,
    fotoUrl: '/demo/encabezado.webp',
    // Los que sugiere el script de fotos: el azul del cielo y el ámbar del atardecer.
    colores: { primario: '#345061', secundario: '#9B663D' },
    enlaces: ENLACES,
    botonDinamico: { tipo: 'compartir' },
    tema: 'tocadiscos',
    lanzamientos: [
      {
        slug: 'entre-rios',
        titulo: 'Entre ríos',
        tipo: 'ep',
        hace: 24,
        portadaUrl: '/demo/portada-entre-rios.webp',
        canciones: [
          {
            slug: 'atardecer-en-el-zulia',
            titulo: 'Atardecer en el Zulia',
            sinPerdida: true,
            historia:
              'Así se vería la historia de una canción. El artista cuenta dónde nació, qué estaba viviendo y a quién se la dedicó. Por ejemplo: «La escribí una tarde de calor, mirando el río desde el puente. Quería que sonara como el final de un día largo.»',
            creditos: [
              { tipo: 'composicion', nombre: 'Artista de ejemplo' },
              {
                tipo: 'produccion',
                nombre: 'Loma Beats',
                artista: 'loma-beats',
              },
              {
                tipo: 'voces',
                nombre: 'Nube Andina',
                artista: 'nube-andina',
                pendiente: true,
              },
              { tipo: 'mezcla', nombre: 'Estudio de ejemplo' },
            ],
          },
          {
            slug: 'calle-diez',
            titulo: 'Calle Diez',
            historia:
              'Aquí el artista puede contar cómo se grabó: en qué estudio, con quién tocó y qué salió mal antes de que saliera bien.',
          },
          { slug: 'brisa-del-pamplonita', titulo: 'Brisa del Pamplonita' },
        ],
      },
    ],
    fechas: [
      {
        slug: 'concierto-de-ejemplo',
        en: 36,
        lugar: 'Concierto de ejemplo',
        ciudad: 'Cúcuta',
      },
    ],
    publicaciones: [
      {
        hace: 5,
        texto:
          'Así quedó el patio para la grabación de anoche. Una guitarra, un micrófono y mucho calor.',
        foto: {
          url: '/demo/encabezado.webp',
          descripcion:
            'Un patio de noche con una tarima de madera, una guitarra, un micrófono y luces colgantes',
        },
        reacciones: ['oyente-ana', 'oyente-luis'],
        comentarios: [
          { de: 'oyente-luis', texto: '¡Qué bonito lugar! ¿Dónde es?' },
        ],
      },
      {
        hace: 80,
        texto: 'Esta fue la primera canción que terminé del EP.',
        cancion: 'atardecer-en-el-zulia',
        reacciones: ['oyente-ana'],
      },
    ],
  },
  {
    slug: 'camilo-rios',
    cuenta: 'artista-prueba',
    nombre: 'Camilo Ríos',
    ciudad: 'Villa del Rosario',
    generos: ['Cantautor', 'Pop'],
    biografiaCorta: 'Canciones de ejemplo escritas a este lado del puente.',
    biografia: NO_EXISTE,
    fundador: true,
    fotoUrl: '/demo/encabezado-camilo.webp',
    colores: { primario: '#2F4A3A', secundario: '#94543A' },
    enlaces: ENLACES,
    botonDinamico: { tipo: 'compartir' },
    tema: 'casete',
    lanzamientos: [
      {
        slug: 'volver-al-puente',
        titulo: 'Volver al puente',
        tipo: 'sencillo',
        hace: 3,
        portadaUrl: '/demo/portada-volver-al-puente.webp',
        canciones: [
          {
            slug: 'volver-al-puente',
            titulo: 'Volver al puente',
            sinPerdida: true,
            historia:
              'Empezó como una nota de voz caminando de vuelta a la casa. La letra cambió tres veces; el coro, nunca.',
            creditos: [
              { tipo: 'composicion', nombre: 'Camilo Ríos' },
              { tipo: 'beat', nombre: 'Loma Beats', artista: 'loma-beats' },
            ],
          },
        ],
      },
      {
        slug: 'maleta-de-carton',
        titulo: 'Maleta de cartón',
        tipo: 'ep',
        hace: 210,
        portadaUrl: '/demo/portada-maleta.webp',
        canciones: [
          {
            slug: 'maleta-de-carton',
            titulo: 'Maleta de cartón',
            historia: 'Para quienes empacaron una vida en una sola maleta.',
          },
          {
            slug: 'sin-permiso',
            titulo: 'Sin permiso',
            explicito: true,
            historia:
              'La única con letra explícita del disco. Salió de una sola toma.',
          },
        ],
      },
    ],
    fechas: [
      {
        slug: 'noche-de-canciones',
        en: 12,
        lugar: 'Noche de canciones (ejemplo)',
        ciudad: 'Villa del Rosario',
      },
    ],
    publicaciones: [
      {
        hace: 2,
        texto:
          'Ya salió «Volver al puente». Gracias por esperarla: la historia completa está en la página de la canción.',
        cancion: 'volver-al-puente',
        reacciones: ['oyente-ana', 'oyente-luis', 'oyente-menor'],
        comentarios: [
          {
            de: 'oyente-ana',
            texto:
              'La tengo en repetición desde la mañana. ¿La vas a tocar en vivo?',
            respuestas: [
              {
                de: 'artista-prueba',
                texto: '¡Sí! La estreno en la noche de canciones.',
              },
              { de: 'oyente-menor', texto: 'Qué emoción.' },
            ],
          },
          { de: 'oyente-luis', texto: 'Me recordó a mi papá. Gracias.' },
        ],
      },
      {
        hace: 50,
        texto:
          'Un pedacito de lo que estoy trabajando. Todavía no tiene nombre: se aceptan ideas.',
        nota: 'Idea sin nombre',
        exclusiva: true,
        reacciones: ['oyente-ana'],
      },
      {
        hace: 120,
        texto: 'Esta historia trae palabras fuertes, así que va marcada.',
        cancion: 'sin-permiso',
        explicita: true,
      },
    ],
  },
  {
    slug: 'nube-andina',
    nombre: 'Nube Andina',
    ciudad: 'Pamplona',
    generos: ['Indie', 'Folk'],
    biografiaCorta: 'Folk de ejemplo para días de neblina.',
    biografia: NO_EXISTE,
    fundador: false,
    fotoUrl: '/demo/encabezado-nube.webp',
    colores: { primario: '#3B4A5C', secundario: '#8A5A4A' },
    enlaces: ENLACES,
    botonDinamico: { tipo: 'compartir' },
    tema: 'casete',
    lanzamientos: [
      {
        slug: 'frio-de-mayo',
        titulo: 'Frío de mayo',
        tipo: 'album',
        hace: 60,
        portadaUrl: '/demo/portada-frio-de-mayo.webp',
        canciones: [
          {
            slug: 'frio-de-mayo',
            titulo: 'Frío de mayo',
            historia: 'La primera del disco y la última que se grabó.',
          },
          { slug: 'neblina', titulo: 'Neblina' },
          { slug: 'camino-de-herradura', titulo: 'Camino de herradura' },
          { slug: 'ultima-buseta', titulo: 'Última buseta' },
        ],
      },
    ],
    fechas: [],
    publicaciones: [
      {
        hace: 28,
        texto:
          'Hoy amaneció así. Con este cielo se escribió la mitad de «Frío de mayo».',
        foto: {
          url: '/demo/encabezado-nube.webp',
          descripcion: 'Montañas verdes bajo un cielo naranja al atardecer',
        },
        reacciones: ['oyente-luis'],
      },
    ],
  },
  {
    slug: 'los-del-malecon',
    nombre: 'Los del Malecón',
    ciudad: 'Cúcuta',
    generos: ['Salsa', 'Tropical'],
    biografiaCorta: 'Orquesta de ejemplo para bailar en el malecón.',
    biografia: NO_EXISTE,
    fundador: true,
    fotoUrl: '/demo/encabezado-malecon.webp',
    colores: { primario: '#6B2B45', secundario: '#8F5A24' },
    enlaces: ENLACES,
    botonDinamico: { tipo: 'compartir' },
    tema: 'tocadiscos',
    lanzamientos: [
      {
        slug: 'malecon',
        titulo: 'Malecón',
        tipo: 'sencillo',
        hace: 9,
        portadaUrl: '/demo/portada-malecon.webp',
        canciones: [{ slug: 'malecon', titulo: 'Malecón', sinPerdida: true }],
      },
    ],
    fechas: [
      {
        slug: 'baile-de-ejemplo',
        en: 20,
        lugar: 'Baile de ejemplo',
        ciudad: 'Cúcuta',
      },
      {
        slug: 'feria-de-ejemplo',
        en: 55,
        lugar: 'Feria de ejemplo',
        ciudad: 'Los Patios',
      },
    ],
    publicaciones: [
      {
        hace: 30,
        texto: '¿Quién se apunta al baile? Vamos a tocar dos horas seguidas.',
        reacciones: ['oyente-luis', 'oyente-ana'],
      },
    ],
  },
  {
    slug: 'dj-catumare',
    cuenta: 'dj-prueba',
    roles: ['dj', 'productor'],
    recibeFechas: true,
    nombre: 'DJ Catumare',
    ciudad: 'Ocaña',
    generos: ['Electrónica'],
    biografiaCorta: 'Sets de ejemplo para ver salir el sol.',
    biografia: NO_EXISTE,
    fundador: false,
    fotoUrl: '/demo/encabezado-dj.webp',
    colores: { primario: '#234B4D', secundario: '#8C6420' },
    enlaces: ENLACES,
    botonDinamico: { tipo: 'compartir' },
    tema: 'tocadiscos',
    lanzamientos: [
      {
        slug: 'amanecer-en-la-pista',
        titulo: 'Amanecer en la pista',
        tipo: 'sencillo',
        hace: 40,
        portadaUrl: '/demo/portada-amanecer.webp',
        canciones: [
          { slug: 'amanecer-en-la-pista', titulo: 'Amanecer en la pista' },
        ],
      },
    ],
    fechas: [],
    publicaciones: [],
  },
  {
    slug: 'loma-beats',
    cuenta: 'productor-prueba',
    roles: ['productor', 'beatmaker'],
    nombre: 'Loma Beats',
    ciudad: 'Los Patios',
    generos: ['Rap', 'Fusión'],
    biografiaCorta: 'Bases de ejemplo hechas a 38 grados.',
    biografia: NO_EXISTE,
    fundador: false,
    fotoUrl: '/demo/encabezado-loma.webp',
    colores: { primario: '#33452B', secundario: '#8E5426' },
    enlaces: ENLACES,
    botonDinamico: { tipo: 'compartir' },
    tema: 'casete',
    lanzamientos: [
      {
        slug: 'treinta-y-ocho-grados',
        titulo: 'Treinta y ocho grados',
        tipo: 'sencillo',
        hace: 95,
        portadaUrl: '/demo/portada-treinta-y-ocho.webp',
        canciones: [
          { slug: 'treinta-y-ocho-grados', titulo: 'Treinta y ocho grados' },
        ],
      },
    ],
    fechas: [],
    publicaciones: [],
  },
];

/** Lo que tiene cada oyente de prueba, para no empezar con la colección vacía. */
export const COLECCIONES_DE_EJEMPLO: readonly {
  de: string;
  sigue: string[];
  guarda: string[];
  playlists: {
    nombre: string;
    descripcion: string;
    publica: boolean;
    canciones: string[];
  }[];
}[] = [
  {
    de: 'oyente-ana',
    sigue: ['artista-de-ejemplo', 'camilo-rios', 'nube-andina'],
    guarda: ['volver-al-puente', 'atardecer-en-el-zulia', 'neblina'],
    playlists: [
      {
        nombre: 'Para la carretera',
        descripcion: 'De Cúcuta a Pamplona, con ventana abierta.',
        publica: true,
        canciones: [
          'volver-al-puente',
          'camino-de-herradura',
          'calle-diez',
          'malecon',
        ],
      },
      {
        nombre: 'Solo mía',
        descripcion: '',
        publica: false,
        canciones: ['frio-de-mayo'],
      },
    ],
  },
  {
    de: 'oyente-luis',
    sigue: ['los-del-malecon', 'camilo-rios'],
    guarda: ['malecon'],
    playlists: [
      {
        nombre: 'Domingo en la casa',
        descripcion: 'Para cocinar sin afán.',
        publica: true,
        canciones: ['malecon', 'atardecer-en-el-zulia', 'maleta-de-carton'],
      },
    ],
  },
  { de: 'oyente-menor', sigue: ['camilo-rios'], guarda: [], playlists: [] },
];
