import { open } from 'node:fs/promises';

/**
 * Qué es un archivo según sus primeros bytes, no según su nombre. Cada formato de audio va
 * con el único lector de ffmpeg que se le permite usar: así un archivo disfrazado (por
 * ejemplo, una lista que apunta a otros archivos) nunca se interpreta como lo que es.
 */
export type FormatoAudio =
  'wav' | 'flac' | 'aiff' | 'mp3' | 'mov' | 'matroska' | 'ogg';
export type FormatoImagen = 'jpeg' | 'png' | 'webp';

export async function primerosBytes(ruta: string): Promise<Buffer> {
  const archivo = await open(ruta, 'r');
  try {
    const { buffer, bytesRead } = await archivo.read(
      Buffer.alloc(16),
      0,
      16,
      0,
    );
    return buffer.subarray(0, bytesRead);
  } finally {
    await archivo.close();
  }
}

const texto = (b: Buffer, desde: number, hasta: number) =>
  b.toString('latin1', desde, hasta);

export function formatoDeAudio(b: Buffer): FormatoAudio | null {
  if (b.length < 12) return null;
  const inicio = texto(b, 0, 4);
  const tipo = texto(b, 8, 12);
  if ((inicio === 'RIFF' || inicio === 'RF64') && tipo === 'WAVE') return 'wav';
  if (inicio === 'fLaC') return 'flac';
  if (inicio === 'FORM' && (tipo === 'AIFF' || tipo === 'AIFC')) return 'aiff';
  if (inicio === 'OggS') return 'ogg';
  if (texto(b, 4, 8) === 'ftyp') return 'mov';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'matroska';
  if (texto(b, 0, 3) === 'ID3') return 'mp3';
  // Cuadro de MPEG capa III: 11 bits en 1, versión válida y capa 01.
  if (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0 && (b[1]! & 0x06) === 0x02)
    return 'mp3';
  return null;
}

export function formatoDeImagen(b: Buffer): FormatoImagen | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.readUInt32BE(0) === 0x89504e47) return 'png';
  if (texto(b, 0, 4) === 'RIFF' && texto(b, 8, 12) === 'WEBP') return 'webp';
  return null;
}
