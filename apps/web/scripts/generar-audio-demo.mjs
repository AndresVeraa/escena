// Genera el audio del "Artista de ejemplo" (public/demo/*.wav).
// Todo se sintetiza aquí: no se usa ninguna grabación ajena.
// Uso: node scripts/generar-audio-demo.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const FRECUENCIA_MUESTREO = 22050;

/** Frecuencia de una nota MIDI (69 = La 440 Hz). */
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Cada pieza: tempo, acordes (notas MIDI, un acorde por compás de 4 tiempos)
 * y una melodía (nota MIDI o null para silencio, una por tiempo).
 */
const piezas = [
  {
    archivo: 'atardecer-en-el-zulia.wav',
    tempo: 92,
    acordes: [
      [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
    ],
    melodia: [76, null, 74, 72, 69, null, 72, 74, 72, null, 67, 64, 67, 69, 71, null],
    vueltas: 4,
  },
  {
    archivo: 'calle-diez.wav',
    tempo: 112,
    acordes: [
      [50, 53, 57], [55, 59, 62], [48, 52, 55], [57, 60, 64],
    ],
    melodia: [74, 77, 74, 72, 71, 72, 74, null, 72, 71, 69, 67, 69, null, 64, 67],
    vueltas: 5,
  },
  {
    archivo: 'brisa-del-pamplonita.wav',
    tempo: 80,
    acordes: [
      [52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57],
    ],
    melodia: [71, null, 72, 74, 76, null, 74, 72, 71, 69, null, 67, 66, null, 67, null],
    vueltas: 3,
  },
];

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

const carpeta = new URL('../public/demo/', import.meta.url);
await mkdir(carpeta, { recursive: true });
for (const pieza of piezas) {
  const muestras = sintetizar(pieza);
  await writeFile(new URL(pieza.archivo, carpeta), aWav(muestras));
  console.log(`${pieza.archivo}: ${(muestras.length / FRECUENCIA_MUESTREO).toFixed(1)} s`);
}
