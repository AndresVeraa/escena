import { eq } from 'drizzle-orm';
import type { BaseDatos } from '../base-datos/base-datos.js';
import { solicitudesFecha } from '../agenda/tablas.js';
import { beats } from '../beats/tablas.js';
import { artistas, sets } from '../catalogo/tablas.js';
import { conversaciones, mensajes } from '../mensajes/tablas.js';
import { metricas } from '../estadisticas/tablas.js';
import { diaHace } from '../estadisticas/metricas.service.js';
import { seguidos } from '../social/tablas.js';

type Ids = Map<string, string>;
const MINUTO = 60_000;

/** Una onda inventada pero siempre igual, para dibujar la muestra. */
const picosDe = (semilla: number) =>
  Array.from({ length: 120 }, (_, i) =>
    Number(
      (
        0.35 +
        0.3 * Math.abs(Math.sin(i * 0.9 + semilla)) +
        0.3 * Math.abs(Math.sin(i * 0.13 * semilla))
      ).toFixed(3),
    ),
  );

/** Lo que ven en Escena Estudio las cuentas de prueba de creadores. Solo desarrollo. */
export async function sembrarEstudio(
  db: BaseDatos,
  personas: Ids,
  { deArtistas, deCanciones }: { deArtistas: Ids; deCanciones: Ids },
  duraciones: Map<string, number>,
  claveDe: (archivo: string) => string,
): Promise<void> {
  const camilo = deArtistas.get('camilo-rios')!;
  const loma = deArtistas.get('loma-beats')!;
  const catumare = deArtistas.get('dj-catumare')!;
  const [uCamilo, uLoma, uDj, uLuis] = [
    'artista-prueba',
    'productor-prueba',
    'dj-prueba',
    'oyente-luis',
  ].map((p) => personas.get(p)!) as [string, string, string, string];

  await db
    .update(artistas)
    .set({
      rider:
        'Dos reproductores con entrada USB, mezclador de cuatro canales, monitor de cabina y una mesa firme a 90 cm.',
      bpmMinimo: 120,
      bpmMaximo: 128,
    })
    .where(eq(artistas.id, catumare));
  await db.insert(sets).values([
    {
      artistaId: catumare,
      titulo: 'Amanecer en Ocaña (set de ejemplo)',
      audioUrl: claveDe('amanecer-en-la-pista.m4a'),
      duracionSegundos: duraciones.get('amanecer-en-la-pista')!,
      picos: picosDe(3),
      pistas: [
        { desde: 0, titulo: 'Entrada', artista: 'DJ Catumare' },
        { desde: 12, titulo: 'Amanecer en la pista', artista: 'DJ Catumare' },
      ],
    },
  ]);
  const deBeat = {
    artistaId: loma,
    audioUrl: claveDe('treinta-y-ocho-grados.m4a'),
    duracionSegundos: duraciones.get('treinta-y-ocho-grados')!,
    estado: 'lista' as const,
    publicado: true,
  };
  await db.insert(beats).values([
    {
      ...deBeat,
      titulo: 'Calor de la frontera',
      bpm: 98,
      tonalidad: 'la-menor',
      genero: 'Afrobeat',
      ambiente: 'calido',
      picos: picosDe(1),
      protegida: true,
    },
    {
      ...deBeat,
      titulo: 'Puente viejo',
      bpm: 84,
      tonalidad: 're-menor',
      genero: 'Rap',
      ambiente: 'oscuro',
      picos: picosDe(2),
    },
    {
      ...deBeat,
      titulo: 'Siesta en Los Patios',
      bpm: 72,
      tonalidad: 'fa-mayor',
      genero: 'Lo-fi',
      ambiente: 'relajado',
      picos: picosDe(5),
    },
  ]);

  // Camilo y Loma se siguen: se escriben directo. El DJ le escribe a Camilo sin que lo siga.
  await db.insert(seguidos).values([
    { usuarioId: uCamilo, artistaId: loma },
    { usuarioId: uLoma, artistaId: camilo },
    { usuarioId: uDj, artistaId: camilo },
  ]);
  const charla = async (
    iniciadorId: string,
    receptorId: string,
    estado: 'aceptada' | 'solicitud',
    textos: [autor: string, texto: string, haceMinutos: number][],
  ) => {
    const cuando = (m: number) => new Date(Date.now() - m * MINUTO);
    const [c] = await db
      .insert(conversaciones)
      .values({
        iniciadorId,
        receptorId,
        estado,
        ultimoEn: cuando(textos.at(-1)![2]),
        leyoIniciador: cuando(textos.at(-1)![2]),
      })
      .returning({ id: conversaciones.id });
    await db.insert(mensajes).values(
      textos.map(([autorId, texto, m]) => ({
        conversacionId: c!.id,
        autorId,
        texto,
        fecha: cuando(m),
      })),
    );
  };
  await charla(uCamilo, uLoma, 'aceptada', [
    [uCamilo, 'Parce, me gustó mucho «Puente viejo». ¿Está libre?', 300],
    [uLoma, 'Sí, está libre. ¿Lo quieres para el EP?', 280],
    [uCamilo, 'Para el sencillo que viene. ¿Hablamos mañana?', 275],
  ]);
  await charla(uDj, uCamilo, 'solicitud', [
    [
      uDj,
      'Hola, soy DJ Catumare, de Ocaña. Quisiera hacer un remix de «Volver al puente». ¿Te suena?',
      90,
    ],
  ]);

  await db.insert(solicitudesFecha).values({
    artistaId: catumare,
    usuarioId: uLuis,
    tipo: 'bar',
    fecha: `${diaHace(-25)}T21:00:00-05:00`,
    lugar: 'Bar de ejemplo',
    ciudad: 'Cúcuta',
    mensaje:
      'Queremos un set de dos horas para el aniversario del bar. ¿Tienes esa fecha libre?',
  });

  const filas = [
    {
      artista: camilo,
      cancion: deCanciones.get('volver-al-puente')!,
      base: 38,
    },
    {
      artista: camilo,
      cancion: deCanciones.get('maleta-de-carton')!,
      base: 17,
    },
    {
      artista: loma,
      cancion: deCanciones.get('treinta-y-ocho-grados')!,
      base: 21,
    },
    {
      artista: catumare,
      cancion: deCanciones.get('amanecer-en-la-pista')!,
      base: 12,
    },
  ].flatMap(({ artista, cancion, base }, n) =>
    Array.from({ length: 45 }, (_, i) => {
      const sube = 1 + (45 - i) / 60;
      const onda = 1 + 0.35 * Math.sin(i * 1.7 + n);
      return {
        artistaId: artista,
        tipo: 'escucha' as const,
        objeto: cancion,
        dia: diaHace(i),
        cantidad: Math.round(base * sube * onda),
      };
    }),
  );
  const extras = [camilo, loma, catumare].flatMap((artistaId, n) =>
    Array.from({ length: 45 }, (_, i) => [
      {
        artistaId,
        tipo: 'visita' as const,
        objeto: 'perfil',
        dia: diaHace(i),
        cantidad: 6 + ((i * 7 + n) % 9),
      },
      {
        artistaId,
        tipo: 'clic' as const,
        objeto: ['spotify', 'youtube', 'apple-music'][i % 3]!,
        dia: diaHace(i),
        cantidad: 1 + ((i + n) % 5),
      },
    ]).flat(),
  );
  await db.insert(metricas).values([...filas, ...extras]);
}
