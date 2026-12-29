import { AwsClient } from 'aws4fetch';

export type ConfiguracionDeposito = {
  cuenta: string;
  claveId: string;
  claveSecreta: string;
  bucket: string;
};

const NOMBRE = /^escena-\d{4}-\d{2}-\d{2}-\d{6}\.copia$/;

/** "escena-2027-01-15-060500.copia": por orden alfabético, la última es la más nueva. */
export const nombreDeCopia = (fecha: Date): string =>
  `escena-${fecha.toISOString().slice(0, 19).replaceAll(':', '').replace('T', '-')}.copia`;

/**
 * El bucket de las copias en R2, aparte del de la música y con su propia clave: quien
 * entrara a la API no podría tocarlas.
 */
export class Deposito {
  private readonly cliente: AwsClient;
  private readonly base: string;

  constructor(
    { cuenta, claveId, claveSecreta, bucket }: ConfiguracionDeposito,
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

  private async operar(url: string, o?: RequestInit): Promise<Response> {
    const r = await this.pedir(
      await this.cliente.sign(url, {
        ...o,
        signal: AbortSignal.timeout(5 * 60_000),
      }),
    );
    if (!r.ok) throw new Error(`El depósito de copias respondió ${r.status}.`);
    return r;
  }

  private direccion(nombre: string): string {
    if (!NOMBRE.test(nombre))
      throw new Error('Ese no es el nombre de una copia.');
    return `${this.base}/${nombre}`;
  }

  async guardar(nombre: string, datos: Buffer): Promise<void> {
    await this.operar(this.direccion(nombre), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(datos),
    });
  }

  async leer(nombre: string): Promise<Buffer> {
    return Buffer.from(
      await (await this.operar(this.direccion(nombre))).arrayBuffer(),
    );
  }

  /** De la más nueva a la más vieja. */
  async listar(): Promise<{ nombre: string; tamano: number }[]> {
    const xml = await (
      await this.operar(`${this.base}?list-type=2&prefix=escena-`)
    ).text();
    return [...xml.matchAll(/<Contents>(.*?)<\/Contents>/gs)]
      .map(([, c]) => ({
        nombre: /<Key>(.*?)<\/Key>/.exec(c!)?.[1] ?? '',
        tamano: Number(/<Size>(\d+)<\/Size>/.exec(c!)?.[1] ?? 0),
      }))
      .filter((c) => NOMBRE.test(c.nombre))
      .sort((a, b) => b.nombre.localeCompare(a.nombre));
  }
}
