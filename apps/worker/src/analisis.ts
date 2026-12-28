import { TONALIDADES, type Envolvente, type Tonalidad } from '@escena/tipos';

/** El audio se analiza en estéreo, a esta frecuencia y con 16 bits. */
export const FRECUENCIA = 11025;
const CANALES = 2;
export const PICOS = 120;
const VENTANAS_POR_SEGUNDO = 20;
/** Para tempo y tonalidad basta un pedazo del medio. */
const SEGUNDOS_MUSICA = 120;
const MAXIMO_GUARDADO = 10 * 60 * FRECUENCIA;
/** 0 VU de un medidor clásico: −18 dBFS de valor eficaz, al 71 % del recorrido. */
const REFERENCIA = 10 ** (-18 / 20);
const CERO_VU = 0.71;

const redondear = (v: number, decimales: number) =>
  Number(v.toFixed(decimales));

/** Recibe el audio por pedazos y va midiendo, sin guardar la canción entera. */
export class Medidor {
  muestras = 0;
  private readonly eficaz: [number[], number[]] = [[], []];
  private suma: [number, number] = [0, 0];
  private enVentana = 0;
  private resto: Buffer = Buffer.alloc(0);
  private mono = new Float32Array(60 * FRECUENCIA);
  private readonly largoVentana = Math.round(FRECUENCIA / VENTANAS_POR_SEGUNDO);

  agregar(trozo: Buffer): void {
    const datos = this.resto.length
      ? Buffer.concat([this.resto, trozo])
      : trozo;
    const cuadro = CANALES * 2;
    const completos = Math.floor(datos.length / cuadro);
    for (let i = 0; i < completos; i++) {
      const izq = datos.readInt16LE(i * cuadro) / 32768;
      const der = datos.readInt16LE(i * cuadro + 2) / 32768;
      this.suma[0] += izq * izq;
      this.suma[1] += der * der;
      if (this.muestras < MAXIMO_GUARDADO) {
        if (this.muestras === this.mono.length) {
          const mas = new Float32Array(this.mono.length * 2);
          mas.set(this.mono);
          this.mono = mas;
        }
        this.mono[this.muestras] = (izq + der) / 2;
      }
      this.muestras++;
      if (++this.enVentana === this.largoVentana) this.cerrarVentana();
    }
    this.resto = Buffer.from(datos.subarray(completos * cuadro));
  }

  private cerrarVentana(): void {
    for (const c of [0, 1] as const)
      this.eficaz[c].push(Math.sqrt(this.suma[c] / this.enVentana));
    this.suma = [0, 0];
    this.enVentana = 0;
  }

  get segundos(): number {
    return this.muestras / FRECUENCIA;
  }

  /** Para los medidores de aguja del casete. Los sets muy largos van con menos detalle. */
  envolvente(): Envolvente {
    if (this.enVentana) this.cerrarVentana();
    const juntar = this.segundos > 3600 ? 2 : 1;
    const canales = this.eficaz.map((valores) => {
      const salida: number[] = [];
      for (let i = 0; i < valores.length; i += juntar) {
        const parte = valores.slice(i, i + juntar);
        const v = Math.sqrt(
          parte.reduce((s, x) => s + x * x, 0) / parte.length,
        );
        salida.push(redondear(Math.min(1, (v / REFERENCIA) * CERO_VU), 2));
      }
      return salida;
    });
    return {
      version: 1,
      muestrasPorSegundo: VENTANAS_POR_SEGUNDO / juntar,
      canales,
    };
  }

  /** La forma de onda que se dibuja: lo más alto llega a 1. */
  picos(): number[] {
    if (this.enVentana) this.cerrarVentana();
    const [izq, der] = this.eficaz;
    const alto = Array.from({ length: PICOS }, (_, i) => {
      const desde = Math.floor((i * izq.length) / PICOS);
      const hasta = Math.max(
        desde + 1,
        Math.floor(((i + 1) * izq.length) / PICOS),
      );
      let maximo = 0;
      for (let j = desde; j < hasta && j < izq.length; j++)
        maximo = Math.max(maximo, izq[j]!, der[j]!);
      return maximo;
    });
    const tope = Math.max(...alto) || 1;
    return alto.map((v) => redondear(v / tope, 3));
  }

  /** El pedazo del medio, para el tempo y la tonalidad. */
  musica(): Float32Array {
    const hay = Math.min(this.muestras, MAXIMO_GUARDADO);
    const largo = Math.min(hay, SEGUNDOS_MUSICA * FRECUENCIA);
    const desde = Math.floor((hay - largo) / 2);
    return this.mono.subarray(desde, desde + largo);
  }
}

// ---------------------------------------------------------------------------
// Tempo y tonalidad. Son una ayuda: quien subió la canción los puede corregir.
// ---------------------------------------------------------------------------

/** Magnitudes de la transformada rápida de Fourier (largo potencia de 2). */
export function espectro(cuadro: Float32Array): Float32Array {
  const n = cuadro.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    let j = 0;
    for (let b = 0; b < bits; b++) j |= ((i >> b) & 1) << (bits - 1 - b);
    const ventana = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    re[j] = cuadro[i]! * ventana;
  }
  for (let largo = 2; largo <= n; largo *= 2) {
    const mitad = largo / 2;
    const paso = (-2 * Math.PI) / largo;
    for (let k = 0; k < mitad; k++) {
      const c = Math.cos(paso * k);
      const s = Math.sin(paso * k);
      for (let i = k; i < n; i += largo) {
        const j = i + mitad;
        const xr = re[j]! * c - im[j]! * s;
        const xi = re[j]! * s + im[j]! * c;
        re[j] = re[i]! - xr;
        im[j] = im[i]! - xi;
        re[i]! += xr;
        im[i]! += xi;
      }
    }
  }
  const mags = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) mags[i] = Math.hypot(re[i]!, im[i]!);
  return mags;
}

const SALTO = 128;
const POR_SEGUNDO = FRECUENCIA / SALTO;

/** Cuánto "golpe" nuevo hay en cada instante: la suma de lo que sube cada frecuencia. */
function golpes(audio: Float32Array): Float32Array {
  const cuadros = Math.max(0, Math.floor((audio.length - 512) / SALTO));
  const subidas = new Float32Array(cuadros);
  let antes: Float32Array | null = null;
  for (let i = 0; i < cuadros; i++) {
    const mags = espectro(audio.slice(i * SALTO, i * SALTO + 512));
    for (let k = 0; k < mags.length; k++) mags[k] = Math.log1p(100 * mags[k]!);
    if (antes)
      for (let k = 0; k < mags.length; k++)
        subidas[i]! += Math.max(0, mags[k]! - antes[k]!);
    antes = mags;
  }
  // Se quita el nivel de fondo de cada medio segundo.
  const radio = Math.round(POR_SEGUNDO / 4);
  let suma = 0;
  const limpias = new Float32Array(cuadros);
  for (let i = -radio; i < cuadros; i++) {
    if (i + radio < cuadros) suma += subidas[i + radio]!;
    if (i - radio - 1 >= 0) suma -= subidas[i - radio - 1]!;
    if (i >= 0) limpias[i] = Math.max(0, subidas[i]! - suma / (2 * radio + 1));
  }
  return limpias;
}

export function detectarBpm(audio: Float32Array): number | null {
  if (audio.length < 8 * FRECUENCIA) return null;
  const g = golpes(audio);
  const auto = (d: number) => {
    let s = 0;
    for (let i = 0; i + d < g.length; i++) s += g[i]! * g[i + d]!;
    return s / (g.length - d);
  };
  const energia = auto(0);
  if (!(energia > 0)) return null;
  const maximo = Math.ceil((60 / 40) * POR_SEGUNDO) * 4 + 4;
  const r = Float64Array.from({ length: maximo }, (_, d) => auto(d) / energia);
  const enPunto = (d: number) => {
    const i = Math.floor(d);
    return r[i]! + (r[i + 1]! - r[i]!) * (d - i);
  };
  let mejor = 0;
  let nota = 0;
  for (let bpm = 60; bpm <= 200; bpm += 0.25) {
    const d = (60 / bpm) * POR_SEGUNDO;
    // El tempo verdadero se repite también a los dos, tres y cuatro golpes.
    const repite =
      (enPunto(d) + enPunto(2 * d) + 0.5 * enPunto(3 * d) + enPunto(4 * d)) /
      3.5;
    // Entre un tempo y su doble, el que la gente marcaría con el pie.
    const peso = Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.7) ** 2);
    if (repite * peso > nota) {
      nota = repite * peso;
      mejor = bpm;
    }
  }
  return nota > 0.08 ? Math.round(mejor) : null;
}

/** Perfiles de Krumhansl y Kessler: cuánto suena cada nota en una tonalidad. */
const MAYOR = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MENOR = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

function correlacion(a: number[], b: number[]): number {
  const ma = a.reduce((s, x) => s + x, 0) / a.length;
  const mb = b.reduce((s, x) => s + x, 0) / b.length;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i]! - ma) * (b[i]! - mb);
    aa += (a[i]! - ma) ** 2;
    bb += (b[i]! - mb) ** 2;
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

export function detectarTonalidad(audio: Float32Array): Tonalidad | null {
  const n = 8192;
  if (audio.length < n * 4) return null;
  const notas = Array.from({ length: 12 }, () => 0);
  for (let i = 0; i + n <= audio.length; i += n / 2) {
    const mags = espectro(audio.slice(i, i + n));
    // De Do2 a Do7: más abajo las notas no se distinguen.
    for (let k = 1; k < mags.length; k++) {
      const hz = (k * FRECUENCIA) / n;
      if (hz < 65 || hz > 2100) continue;
      // Solo las cimas: lo demás es ruido entre notas.
      if (mags[k]! < mags[k - 1]! || mags[k]! < (mags[k + 1] ?? 0)) continue;
      const nota = ((Math.round(12 * Math.log2(hz / 440)) % 12) + 21) % 12;
      notas[nota]! += Math.sqrt(mags[k]!);
    }
  }
  let mejor = 0;
  let nota = 0;
  for (let t = 0; t < 12; t++)
    for (const [modo, perfil] of [MAYOR, MENOR].entries()) {
      const c = correlacion(
        notas,
        notas.map((_, i) => perfil[(i - t + 12) % 12]!),
      );
      if (c > nota) {
        nota = c;
        mejor = t * 2 + modo;
      }
    }
  return nota > 0.5 ? TONALIDADES[mejor]! : null;
}
