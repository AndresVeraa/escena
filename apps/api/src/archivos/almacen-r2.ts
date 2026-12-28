import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import { AwsClient } from 'aws4fetch';
import {
  claveValida,
  DURACION_ESCRITURA_MS,
  DURACION_MS,
  inicioDeVentana,
  prefijoValido,
  type Almacen,
  type Parte,
  type Trozo,
} from './almacen.js';

export type ConfiguracionR2 = {
  cuenta: string;
  claveId: string;
  claveSecreta: string;
  bucket: string;
};

/** Cloudflare R2 (producción). El bucket es privado: solo se lee con firma. */
export class AlmacenR2 implements Almacen {
  private readonly cliente: AwsClient;
  private readonly base: string;

  constructor(
    { cuenta, claveId, claveSecreta, bucket }: ConfiguracionR2,
    private readonly pedir: typeof fetch = fetch,
  ) {
    this.cliente = new AwsClient({
      accessKeyId: claveId,
      secretAccessKey: claveSecreta,
      service: 's3',
      region: 'auto',
    });
    this.base = `https://${cuenta}.r2.cloudflarestorage.com/${bucket}`;
  }

  private direccion(clave: string): URL {
    if (!claveValida(clave)) throw new Error('Nombre de archivo no válido.');
    return new URL(`${this.base}/${clave}`);
  }

  async guardar(clave: string, datos: Buffer, tipo: string): Promise<void> {
    const peticion = await this.cliente.sign(this.direccion(clave), {
      method: 'PUT',
      headers: { 'Content-Type': tipo },
      body: new Uint8Array(datos),
    });
    const r = await this.pedir(peticion);
    if (!r.ok) throw new Error(`R2 no guardó el archivo (estado ${r.status}).`);
  }

  async firmar(clave: string): Promise<string> {
    const url = this.direccion(clave);
    url.searchParams.set('X-Amz-Expires', String(DURACION_MS / 1000));
    const fecha = new Date(inicioDeVentana())
      .toISOString()
      .replace(/[:-]|\.\d{3}/g, '');
    const { url: firmada } = await this.cliente.sign(url, {
      method: 'GET',
      aws: { signQuery: true, datetime: fecha },
    });
    return firmada;
  }

  async leer(
    clave: string,
    desde: number,
    hasta?: number,
  ): Promise<Trozo | null> {
    const r = await this.pedir(
      await this.cliente.sign(this.direccion(clave), {
        method: 'GET',
        headers: { Range: `bytes=${desde}-${hasta ?? ''}` },
      }),
    );
    if (r.status === 404 || r.status === 416) {
      await r.body?.cancel();
      return null;
    }
    const rango = /^bytes \d+-(\d+)\/(\d+)$/.exec(
      r.headers.get('content-range') ?? '',
    );
    if (r.status !== 206 || !rango || !r.body)
      throw new Error(`R2 no entregó el archivo (estado ${r.status}).`);
    return {
      datos: Readable.fromWeb(r.body as ReadableStream),
      hasta: Number(rango[1]),
      total: Number(rango[2]),
    };
  }

  /** Firma una dirección para que otro (el navegador, el worker) escriba con ella. */
  private async paraEscribir(url: URL, encabezados: Record<string, string>) {
    url.searchParams.set('X-Amz-Expires', String(DURACION_ESCRITURA_MS / 1000));
    const { url: firmada } = await this.cliente.sign(url, {
      method: 'PUT',
      headers: encabezados,
      // Los encabezados van dentro de la firma: con otro tamaño o tipo, R2 la rechaza.
      aws: { signQuery: true, allHeaders: true },
    });
    return firmada;
  }

  firmarEscritura(clave: string, tipo: string): Promise<string> {
    return this.paraEscribir(this.direccion(clave), { 'Content-Type': tipo });
  }

  firmarParte(
    clave: string,
    subida: string,
    numero: number,
    tamano: number,
  ): Promise<string> {
    const url = this.direccion(clave);
    url.searchParams.set('partNumber', String(numero));
    url.searchParams.set('uploadId', subida);
    return this.paraEscribir(url, { 'Content-Length': String(tamano) });
  }

  private async operar(
    metodo: string,
    url: URL,
    cuerpo?: string,
  ): Promise<string> {
    const r = await this.pedir(
      await this.cliente.sign(url, { method: metodo, body: cuerpo }),
    );
    const texto = await r.text();
    // Completar una subida puede responder 200 con un error adentro.
    if (!r.ok || texto.includes('<Error>'))
      throw new Error(`R2 no pudo hacer la operación (estado ${r.status}).`);
    return texto;
  }

  async iniciarSubida(clave: string): Promise<string> {
    const url = this.direccion(clave);
    url.searchParams.set('uploads', '');
    const id = etiqueta(await this.operar('POST', url), 'UploadId');
    if (!id) throw new Error('R2 no abrió la subida.');
    return id;
  }

  async partes(clave: string, subida: string): Promise<Parte[]> {
    const url = this.direccion(clave);
    url.searchParams.set('uploadId', subida);
    const xml = await this.operar('GET', url);
    return bloques(xml, 'Part').map((p) => ({
      numero: Number(etiqueta(p, 'PartNumber')),
      tamano: Number(etiqueta(p, 'Size')),
      etiqueta: etiqueta(p, 'ETag') ?? '',
    }));
  }

  async completarSubida(
    clave: string,
    subida: string,
    partes: Parte[],
  ): Promise<void> {
    const url = this.direccion(clave);
    url.searchParams.set('uploadId', subida);
    const lista = partes
      .map(
        (p) =>
          `<Part><PartNumber>${p.numero}</PartNumber><ETag>${p.etiqueta}</ETag></Part>`,
      )
      .join('');
    await this.operar(
      'POST',
      url,
      `<CompleteMultipartUpload>${lista}</CompleteMultipartUpload>`,
    );
  }

  async borrarCarpeta(prefijo: string): Promise<void> {
    if (!prefijoValido(prefijo)) throw new Error('Carpeta no válida.');
    const url = new URL(this.base);
    url.searchParams.set('list-type', '2');
    url.searchParams.set('prefix', prefijo);
    // Un medio tiene pocos archivos: caben en una sola página de resultados.
    const claves = bloques(await this.operar('GET', url), 'Contents').map((c) =>
      etiqueta(c, 'Key'),
    );
    for (const clave of claves)
      if (clave?.startsWith(prefijo))
        await this.operar('DELETE', this.direccion(clave));
  }
}

const bloques = (xml: string, nombre: string): string[] =>
  [...xml.matchAll(new RegExp(`<${nombre}>(.*?)</${nombre}>`, 'gs'))].map(
    (m) => m[1]!,
  );
/** El ETag llega entre comillas escritas como entidad: se devuelve tal cual. */
const etiqueta = (xml: string, nombre: string): string | undefined =>
  bloques(xml, nombre)[0];
