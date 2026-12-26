// Genera el audio de los artistas de ejemplo. Todo se sintetiza aquí: no se usa ninguna
// grabación ajena. Deja las dos calidades en apps/api/semilla/audio (la API las copia al
// almacén al sembrar) y la envolvente de cada una en public/demo/envolventes.
// Uso: pnpm --filter @escena/web audio:ejemplo   (necesita ffmpeg; ver FFMPEG abajo)
import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** ffmpeg del PATH, o la ruta que diga la variable FFMPEG. */
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const FRECUENCIA_MUESTREO = 44100;

/** Frecuencia de una nota MIDI (69 = La 440 Hz). */
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Cada pieza: tempo, acordes (notas MIDI, un acorde por compás de 4 tiempos)
 * y una melodía (nota MIDI o null para silencio, una por tiempo).
 */
const La = [57, 60, 64], Fa = [53, 57, 60], Do = [48, 52, 55], Sol = [55, 59, 62];
const Re = [50, 53, 57], Mi = [52, 55, 59], SiB = [58, 62, 65];
const piezas = [
  {
    nombre: 'atardecer-en-el-zulia',
    tempo: 92,
    acordes: [
      [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
    ],
    melodia: [76, null, 74, 72, 69, null, 72, 74, 72, null, 67, 64, 67, 69, 71, null],
    vueltas: 4,
  },
  {
    nombre: 'calle-diez',
    tempo: 112,
    acordes: [
      [50, 53, 57], [55, 59, 62], [48, 52, 55], [57, 60, 64],
    ],
    melodia: [74, 77, 74, 72, 71, 72, 74, null, 72, 71, 69, 67, 69, null, 64, 67],
    vueltas: 5,
  },
  {
    nombre: 'brisa-del-pamplonita',
    tempo: 80,
    acordes: [
      [52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57],
    ],
    melodia: [71, null, 72, 74, 76, null, 74, 72, 71, 69, null, 67, 66, null, 67, null],
    vueltas: 3,
  },
  { nombre: 'volver-al-puente', tempo: 88, acordes: [Do, Sol, La, Fa], melodia: [67, null, 72, 71, 69, 67, null, 64, 65, null, 69, 67, 64, null, 62, null], vueltas: 2 },
  { nombre: 'maleta-de-carton', tempo: 104, acordes: [La, Do, Sol, Re], melodia: [69, 72, null, 76, 74, null, 72, 69, 67, null, 71, 74, 72, 71, 69, null], vueltas: 3 },
  { nombre: 'sin-permiso', tempo: 120, acordes: [Re, SiB, Fa, Do], melodia: [62, 62, 65, null, 69, 67, 65, null, 62, null, 60, 62, 65, null, 64, 62], vueltas: 3 },
  { nombre: 'frio-de-mayo', tempo: 72, acordes: [Mi, Do, Sol, Re], melodia: [71, null, null, 74, 72, null, 71, null, 67, null, null, 71, 69, null, null, null], vueltas: 2 },
  { nombre: 'neblina', tempo: 76, acordes: [Fa, La, Do, Sol], melodia: [72, null, 69, null, 76, null, 72, null, 67, 69, null, 72, 71, null, 67, null], vueltas: 2 },
  { nombre: 'camino-de-herradura', tempo: 96, acordes: [Sol, Re, Mi, Do], melodia: [74, 71, 67, null, 69, null, 74, 72, 71, 67, null, 64, 67, null, 69, null], vueltas: 2 },
  { nombre: 'ultima-buseta', tempo: 84, acordes: [La, Mi, Fa, Do], melodia: [76, 74, null, 72, 71, null, 67, null, 69, 72, null, 69, 67, null, 64, null], vueltas: 2 },
  { nombre: 'malecon', tempo: 116, acordes: [Re, Sol, Do, La], melodia: [69, null, 74, 77, 74, 71, null, 67, 72, 76, null, 72, 69, 67, 69, null], vueltas: 3 },
  { nombre: 'amanecer-en-la-pista', tempo: 126, acordes: [La, La, Fa, Sol], melodia: [69, null, 69, 72, null, 69, 76, null, 65, null, 69, 72, 67, 71, 74, null], vueltas: 3 },
  { nombre: 'treinta-y-ocho-grados', tempo: 90, acordes: [Mi, Mi, Do, Re], melodia: [64, 67, null, 64, 71, null, 67, null, 60, 64, 67, null, 62, 66, 69, null], vueltas: 2 },
  { nombre: 'nota-de-voz', tempo: 70, acordes: [Do, Fa], melodia: [64, 67, 72, null, 69, 65, 67, null], vueltas: 1 },
];
/** Las que también se guardan sin pérdida, para probar esa calidad. */
const SIN_PERDIDA = new Set(['atardecer-en-el-zulia', 'volver-al-puente', 'malecon']);

function sintetizar({ tempo, acordes, melodia, vueltas }) {
  const segundosPorTiempo = 60 / tempo;
  const tiempos = acordes.length * 4 * vueltas;
  const total = Math.ceil((tiempos * segundosPorTiempo + 2) * FRECUENCIA_MUESTREO);
  const muestras = new Float32Array(total);

  const nota = (frecuencia, inicio, duracion, volumen, tipo) => {
    const desde = Math.floor(inicio * FRECUENCIA_MUESTREO);
    const largo = Math.floor(duracion * FRECUENCIA_MUESTREO);
    for (let i = 0; i < largo && desde + i < total; i++) {
      const t = i / FRECUENCIA_MUESTREO;
      // Envolvente: ataque corto y caída suave.
      const ataque = Math.min(1, t / (tipo === 'pad' ? 0.25 : 0.01));
      const caida = tipo === 'pad' ? Math.min(1, (duracion - t) / 0.4) : Math.exp(-t * 3.2);
      const fase = 2 * Math.PI * frecuencia * t;
      const onda =
        tipo === 'pad'
          ? Math.sin(fase) * 0.6 + Math.sin(fase * 2) * 0.15 + Math.sin(fase * 1.003) * 0.25
          : Math.sin(fase) * 0.7 + Math.sin(fase * 2) * 0.2 + Math.sin(fase * 3) * 0.1;
      muestras[desde + i] += onda * ataque * Math.max(0, caida) * volumen;
    }
  };

  const golpe = (inicio, volumen, grave) => {
    const desde = Math.floor(inicio * FRECUENCIA_MUESTREO);
    const largo = Math.floor(0.25 * FRECUENCIA_MUESTREO);
    let semilla = desde + 1;
    for (let i = 0; i < largo && desde + i < total; i++) {
      const t = i / FRECUENCIA_MUESTREO;
      semilla = (semilla * 16807) % 2147483647;
      const ruido = (semilla / 2147483647) * 2 - 1;
      const cuerpo = grave ? Math.sin(2 * Math.PI * (60 + 80 * Math.exp(-t * 30)) * t) : ruido * 0.5;
      muestras[desde + i] += cuerpo * Math.exp(-t * (grave ? 12 : 28)) * volumen;
    }
  };

  for (let tiempo = 0; tiempo < tiempos; tiempo++) {
    const inicio = 1 + tiempo * segundosPorTiempo;
    const compas = Math.floor(tiempo / 4) % acordes.length;
    if (tiempo % 4 === 0) {
      for (const midi of acordes[compas]) nota(hz(midi), inicio, segundosPorTiempo * 4, 0.09, 'pad');
      nota(hz(acordes[compas][0] - 12), inicio, segundosPorTiempo * 2, 0.22, 'pluck');
    }
    const melodico = melodia[tiempo % melodia.length];
    if (melodico !== null) nota(hz(melodico), inicio, segundosPorTiempo * 1.8, 0.16, 'pluck');
    golpe(inicio, tiempo % 2 === 0 ? 0.35 : 0.18, tiempo % 2 === 0);
    golpe(inicio + segundosPorTiempo / 2, 0.08, false);
  }

  // Normaliza para que no sature.
  let pico = 0;
  for (const m of muestras) pico = Math.max(pico, Math.abs(m));
  const ganancia = 0.85 / (pico || 1);
  return muestras.map((m) => m * ganancia);
}

function aWav(muestras) {
  const datos = Buffer.alloc(muestras.length * 2);
  muestras.forEach((m, i) => datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m)) * 32767), i * 2));
  const cabecera = Buffer.alloc(44);
  cabecera.write('RIFF', 0);
  cabecera.writeUInt32LE(36 + datos.length, 4);
  cabecera.write('WAVEfmt ', 8);
  cabecera.writeUInt32LE(16, 16);
  cabecera.writeUInt16LE(1, 20); // PCM
  cabecera.writeUInt16LE(1, 22); // mono
  cabecera.writeUInt32LE(FRECUENCIA_MUESTREO, 24);
  cabecera.writeUInt32LE(FRECUENCIA_MUESTREO * 2, 28);
  cabecera.writeUInt16LE(2, 32);
  cabecera.writeUInt16LE(16, 34);
  cabecera.write('data', 36);
  cabecera.writeUInt32LE(datos.length, 40);
  return Buffer.concat([cabecera, datos]);
}

const MUESTRAS_POR_SEGUNDO = 20;
/** 0 VU de un medidor clásico: −18 dBFS de valor eficaz, al 71 % del recorrido. */
const REFERENCIA = 10 ** (-18 / 20);
const CERO_VU = 0.71;

/** Volumen a lo largo de la canción, para los medidores de aguja del casete. */
function envolvente(muestras) {
  const ventana = Math.round(FRECUENCIA_MUESTREO / MUESTRAS_POR_SEGUNDO);
  const valores = [];
  for (let desde = 0; desde < muestras.length; desde += ventana) {
    const parte = muestras.subarray(desde, desde + ventana);
    const eficaz = Math.sqrt(parte.reduce((s, m) => s + m * m, 0) / parte.length);
    // La aguja de un medidor de volumen se mueve con la amplitud (no con los decibeles).
    valores.push(Math.round(Math.min(1, (eficaz / REFERENCIA) * CERO_VU) * 100) / 100);
  }
  return { version: 1, muestrasPorSegundo: MUESTRAS_POR_SEGUNDO, canales: [valores] };
}

/** Convierte el WAV que está en memoria; no se deja en el disco. */
function convertir(wav, opciones, salida) {
  const r = spawnSync(
    FFMPEG,
    ['-v', 'error', '-y', '-i', 'pipe:0', '-map_metadata', '-1', ...opciones, fileURLToPath(salida)],
    { input: wav },
  );
  if (r.error) throw new Error(`No se pudo usar ffmpeg (${r.error.message}).`);
  if (r.status !== 0) throw new Error(r.stderr.toString());
}

const audio = new URL('../../api/semilla/audio/', import.meta.url);
const envolventes = new URL('../public/demo/envolventes/', import.meta.url);
await mkdir(audio, { recursive: true });
await mkdir(envolventes, { recursive: true });
const duraciones = {};
for (const pieza of piezas) {
  const { nombre } = pieza;
  const muestras = sintetizar(pieza);
  const wav = aWav(muestras);
  // 128 kbps en mono: sobra para estas piezas y no llena el repositorio.
  convertir(wav, ['-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'], new URL(`${nombre}.m4a`, audio));
  if (SIN_PERDIDA.has(nombre))
    convertir(wav, ['-c:a', 'flac', '-compression_level', '12'], new URL(`${nombre}.flac`, audio));
  await writeFile(new URL(`${nombre}.json`, envolventes), JSON.stringify(envolvente(muestras)));
  duraciones[nombre] = Math.round(muestras.length / FRECUENCIA_MUESTREO);
  console.log(`${nombre}: ${duraciones[nombre]} s`);
}
await writeFile(new URL('duraciones.json', audio), `${JSON.stringify(duraciones, null, 2)}\n`);
