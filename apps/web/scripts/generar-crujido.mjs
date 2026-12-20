// Genera el crujido suave que suena cuando la aguja toca el disco (public/temas/tocadiscos/crujido.wav).
// Sintetizado aquí: ruido filtrado y algunos chasquidos. Uso: node scripts/generar-crujido.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const MUESTREO = 22050;
const DURACION = 0.55;
const total = Math.round(MUESTREO * DURACION);
const muestras = new Float32Array(total);

let semilla = 12345;
const azar = () =>
  ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;

// Golpe sordo de la aguja al tocar (grave y corto).
for (let i = 0; i < total; i++) {
  const t = i / MUESTREO;
  muestras[i] += Math.sin(2 * Math.PI * 70 * t) * Math.exp(-t * 40) * 0.5;
}
// Siseo del surco de entrada: ruido con filtro paso bajo, que se desvanece.
let filtrado = 0;
for (let i = 0; i < total; i++) {
  const t = i / MUESTREO;
  filtrado += (azar() - filtrado) * 0.18;
  const envolvente = Math.min(1, t / 0.02) * Math.exp(-t * 4.5);
  muestras[i] += filtrado * envolvente * 0.35;
}
// Unos pocos chasquidos de polvo.
for (const inicio of [0.03, 0.11, 0.19, 0.34, 0.42]) {
  const desde = Math.round(inicio * MUESTREO);
  const fuerza = 0.25 + Math.abs(azar()) * 0.35;
  for (let i = 0; i < 40 && desde + i < total; i++)
    muestras[desde + i] += azar() * fuerza * Math.exp(-i / 6);
}
// Normaliza a un nivel suave (−12 dB) y termina en silencio.
let pico = 0;
for (const m of muestras) pico = Math.max(pico, Math.abs(m));
const datos = Buffer.alloc(total * 2);
for (let i = 0; i < total; i++) {
  const final = Math.min(1, (total - i) / (0.05 * MUESTREO));
  datos.writeInt16LE(
    Math.round((muestras[i] / pico) * 0.25 * final * 32767),
    i * 2,
  );
}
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

const carpeta = new URL('../public/temas/tocadiscos/', import.meta.url);
await mkdir(carpeta, { recursive: true });
await writeFile(
  new URL('crujido.wav', carpeta),
  Buffer.concat([cabecera, datos]),
);
console.log(`crujido.wav: ${DURACION} s`);
