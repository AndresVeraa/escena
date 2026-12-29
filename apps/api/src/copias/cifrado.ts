import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createGunzip, createGzip } from 'node:zlib';
import { Readable } from 'node:stream';

/** Va al comienzo del archivo y queda sellado con él: dice cómo leerlo. */
const MARCA = Buffer.from('ESCENA-COPIA-1\n');
const NONCE = 12;
const SELLO = 16;

/** 32 bytes al azar, escritos en base64url. */
export const claveDeCopias = (texto: string): Buffer => {
  const clave = Buffer.from(texto, 'base64url');
  if (clave.length !== 32) throw new Error('CLAVE_COPIAS no sirve.');
  return clave;
};

/** Comprime y cifra (AES-256-GCM): sin la clave no se lee ni se puede cambiar nada. */
export async function cerrar(
  lineas: AsyncIterable<string>,
  clave: Buffer,
): Promise<Buffer> {
  const nonce = randomBytes(NONCE);
  const cifrador = createCipheriv('aes-256-gcm', clave, nonce);
  cifrador.setAAD(MARCA);
  const partes: Buffer[] = [];
  const gzip = createGzip();
  gzip.on('data', (d: Buffer) => partes.push(cifrador.update(d)));
  const fin = once(gzip, 'end');
  for await (const linea of lineas)
    if (!gzip.write(`${linea}\n`)) await once(gzip, 'drain');
  gzip.end();
  await fin;
  partes.push(cifrador.final());
  return Buffer.concat([MARCA, nonce, ...partes, cifrador.getAuthTag()]);
}

/** Comprueba el sello ANTES de entregar una sola línea. */
export function abrir(archivo: Buffer, clave: Buffer): AsyncIterable<string> {
  const inicio = MARCA.length + NONCE;
  if (
    archivo.length < inicio + SELLO ||
    !archivo.subarray(0, MARCA.length).equals(MARCA)
  )
    throw new Error('Ese archivo no es una copia de Escena.');
  const descifrador = createDecipheriv(
    'aes-256-gcm',
    clave,
    archivo.subarray(MARCA.length, inicio),
    { authTagLength: SELLO },
  );
  descifrador.setAAD(MARCA);
  descifrador.setAuthTag(archivo.subarray(-SELLO));
  let comprimido: Buffer;
  try {
    comprimido = Buffer.concat([
      descifrador.update(archivo.subarray(inicio, -SELLO)),
      descifrador.final(),
    ]);
  } catch {
    throw new Error('La copia está dañada, o CLAVE_COPIAS no es la suya.');
  }
  return enLineas(comprimido);
}

/**
 * Corta solo en "\n". El lector de líneas de Node también corta en otros separadores que
 * alguien puede pegar en un texto (U+2028), y pierde lo que llega antes de que lo escuchen.
 */
async function* enLineas(comprimido: Buffer): AsyncGenerator<string> {
  let resto: Buffer[] = [];
  const texto = Readable.from([comprimido]).pipe(createGunzip());
  for await (const trozo of texto as AsyncIterable<Buffer>) {
    let desde = 0;
    for (
      let fin = trozo.indexOf(10);
      fin !== -1;
      fin = trozo.indexOf(10, desde)
    ) {
      yield Buffer.concat([...resto, trozo.subarray(desde, fin)]).toString();
      resto = [];
      desde = fin + 1;
    }
    resto.push(trozo.subarray(desde));
  }
}
