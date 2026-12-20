// Calcula la envolvente del volumen de cada canción de ejemplo (public/demo/envolventes/*.json)
// para los medidores de aguja del casete. Con canciones reales lo hará el worker.
// Uso: node scripts/generar-envolventes-demo.mjs
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const MUESTRAS_POR_SEGUNDO = 20;
/** 0 VU de un medidor clásico: −18 dBFS de valor eficaz. */
const REFERENCIA = 10 ** (-18 / 20);
/** En la escala del medidor, la marca de 0 VU está al 71% del recorrido. */
const CERO_VU = 0.71;

/** Lee un WAV PCM de 16 bits (mono o estéreo). */
function leerWav(datos) {
  if (datos.toString('ascii', 0, 4) !== 'RIFF' || datos.toString('ascii', 8, 12) !== 'WAVE')
    throw new Error('No es un WAV');
  let pos = 12;
  let formato;
  while (pos + 8 <= datos.length) {
    const id = datos.toString('ascii', pos, pos + 4);
    const largo = datos.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      formato = {
        canales: datos.readUInt16LE(pos + 10),
        muestreo: datos.readUInt32LE(pos + 12),
        bits: datos.readUInt16LE(pos + 22),
      };
    } else if (id === 'data') {
      if (!formato || formato.bits !== 16) throw new Error('Solo WAV de 16 bits');
      const cuadros = Math.floor(largo / (2 * formato.canales));
      const canales = Array.from({ length: formato.canales }, () => new Float32Array(cuadros));
      for (let i = 0; i < cuadros; i++)
        for (let c = 0; c < formato.canales; c++)
          canales[c][i] = datos.readInt16LE(pos + 8 + (i * formato.canales + c) * 2) / 32768;
      return { muestreo: formato.muestreo, canales };
    }
    pos += 8 + largo + (largo % 2);
  }
  throw new Error('WAV sin datos');
}

const carpetaAudio = new URL('../public/demo/', import.meta.url);
const carpetaSalida = new URL('envolventes/', carpetaAudio);
await mkdir(carpetaSalida, { recursive: true });

for (const archivo of (await readdir(carpetaAudio)).filter((a) => a.endsWith('.wav'))) {
  const { muestreo, canales } = leerWav(await readFile(new URL(archivo, carpetaAudio)));
  const ventana = Math.round(muestreo / MUESTRAS_POR_SEGUNDO);
  const envolvente = canales.map((canal) => {
    const valores = [];
    for (let desde = 0; desde < canal.length; desde += ventana) {
      let suma = 0;
      const hasta = Math.min(canal.length, desde + ventana);
      for (let i = desde; i < hasta; i++) suma += canal[i] ** 2;
      const eficaz = Math.sqrt(suma / Math.max(1, hasta - desde));
      // La aguja de un medidor de volumen se mueve con la amplitud (no con los decibeles).
      valores.push(Math.round(Math.min(1, (eficaz / REFERENCIA) * CERO_VU) * 100) / 100);
    }
    return valores;
  });
  const nombre = archivo.replace(/\.wav$/, '.json');
  await writeFile(
    new URL(nombre, carpetaSalida),
    JSON.stringify({ version: 1, muestrasPorSegundo: MUESTRAS_POR_SEGUNDO, canales: envolvente }),
  );
  const todos = envolvente.flat();
  const promedio = todos.reduce((s, v) => s + v, 0) / todos.length;
  console.log(`${nombre}: ${todos.length} valores, promedio ${promedio.toFixed(2)}, máximo ${Math.max(...todos)}`);
}
