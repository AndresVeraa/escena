import { AwsClient } from 'aws4fetch';
import {
  claveValida,
  DURACION_MS,
  inicioDeVentana,
  type Almacen,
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
}
