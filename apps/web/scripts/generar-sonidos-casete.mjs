// Genera los sonidos del casete (public/temas/casete/): el golpe de una tecla mecánica
// y la cinta corriendo al adelantar o retroceder (en bucle, sin salto al empalmar).
// Sintetizados aquí, sin grabaciones ajenas. Uso: node scripts/generar-sonidos-casete.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const MUESTREO = 22050;
let semilla = 2024;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;

function wav(muestras, nivel) {
  let pico = 0;
  for (const m of muestras) pico = Math.max(pico, Math.abs(m));
  const datos = Buffer.alloc(muestras.length * 2);
  muestras.forEach((m, i) => datos.writeInt16LE(Math.round((m / pico) * nivel * 32767), i * 2));
  const cabecera = Buffer.alloc(44);
  cabecera.write('RIFF', 0);
  cabecera.writeUInt32LE(36 + datos.length, 4);
  cabecera.write('WAVEfmt ', 8);
  cabecera.writeUInt32LE(16, 16);
  cabecera.writeUInt16LE(1, 20);
  cabecera.writeUInt16LE(1, 22);
  cabecera.writeUInt32LE(MUESTREO, 24);
  cabecera.writeUInt32LE(MUESTREO * 2, 28);
  cabecera.writeUInt16LE(2, 32);
  cabecera.writeUInt16LE(16, 34);
  cabecera.write('data', 36);
  cabecera.writeUInt32LE(datos.length, 40);
  return Buffer.concat([cabecera, datos]);
}

// Tecla: el chasquido del resorte y el golpe sordo del mecanismo que engancha.
function tecla() {
  const total = Math.round(MUESTREO * 0.16);
  const m = new Float32Array(total);
  let filtrado = 0;
  for (let i = 0; i < total; i++) {
    const t = i / MUESTREO;
    filtrado += (azar() - filtrado) * 0.55;
    m[i] += filtrado * Math.exp(-t * 90) * 0.8; // chasquido
    const golpe = Math.max(0, t - 0.018); // el mecanismo engancha un instante después
    m[i] += Math.sin(2 * Math.PI * 140 * golpe) * Math.exp(-golpe * 55) * (golpe > 0 ? 0.9 : 0);
    m[i] += Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 160) * 0.25; // el metal
  }
  return wav(m, 0.5);
}

// Cinta corriendo: el roce de la cinta (ruido suave) y el silbido de los carretes.
// Dura 1 segundo con un número entero de ciclos para que el bucle empalme sin salto.
function cinta() {
  const total = MUESTREO;
  const m = new Float32Array(total);
  let filtrado = 0;
  let filtrado2 = 0;
  for (let i = 0; i < total; i++) {
    const t = i / MUESTREO;
    filtrado += (azar() - filtrado) * 0.12;
    filtrado2 += (filtrado - filtrado2) * 0.3;
    const roce = filtrado2 * (0.8 + 0.2 * Math.sin(2 * Math.PI * 6 * t));
    const silbido =
      Math.sin(2 * Math.PI * 880 * t + 3 * Math.sin(2 * Math.PI * 4 * t)) * 0.06 +
      Math.sin(2 * Math.PI * 1320 * t) * 0.03;
    m[i] = roce + silbido;
  }
  // Funde el final con el principio para que el ruido no "salte" al repetirse.
  const fundido = Math.round(MUESTREO * 0.08);
  for (let i = 0; i < fundido; i++) {
    const k = i / fundido;
    m[i] = m[i] * k + m[total - fundido + i] * (1 - k);
  }
  return wav(m.subarray(0, total - fundido), 0.35);
}

const carpeta = new URL('../public/temas/casete/', import.meta.url);
await mkdir(carpeta, { recursive: true });
await writeFile(new URL('tecla.wav', carpeta), tecla());
await writeFile(new URL('cinta.wav', carpeta), cinta());
console.log('tecla.wav y cinta.wav listos');
