import { describe, expect, it } from 'vitest';
import { crearGeometria } from './geometria';
import { crearLado } from './lado';
import { TEMA_TOCADISCOS } from './manifiesto';
import {
  avanzar,
  estadoInstantaneo,
  PAUSA_MAXIMA_MS,
  posicionesCambio,
  VUELTAS_POR_SEGUNDO,
  type EstadoTocadiscos,
  type EventoTocadiscos,
  type Objetivo,
} from './motor';

const geo = crearGeometria(TEMA_TOCADISCOS);
/** La mayoría de las pruebas usan un EP (12 pulgadas). */
const g12 = geo.formatos['12'];
const g7 = geo.formatos['7'];
const PASO = 1 / 60;
const VPS = VUELTAS_POR_SEGUNDO;

const objetivo = (cambios: Partial<Objetivo> = {}): Objetivo => ({
  modo: 'sonando',
  discoId: 'a',
  formato: '12',
  progreso: 0,
  pausadoDesde: null,
  aterrizaje: { id: 0, pendiente: false },
  arrastre: null,
  ...cambios,
});

type Fotograma = {
  t: number;
  estado: EstadoTocadiscos;
  eventos: EventoTocadiscos[];
};

/** Simula `segundos` a 60 fotogramas por segundo. El objetivo puede cambiar con el tiempo. */
function simular(
  inicial: EstadoTocadiscos,
  obj: Objetivo | ((t: number) => Objetivo),
  segundos: number,
  ahoraInicial = 1_000_000,
) {
  const fotogramas: Fotograma[] = [];
  let estado = inicial;
  for (let i = 1; i <= Math.round(segundos / PASO); i++) {
    const t = i * PASO;
    const o = typeof obj === 'function' ? obj(t) : obj;
    const r = avanzar(estado, o, PASO, ahoraInicial + t * 1000, geo);
    estado = r.estado;
    fotogramas.push({ t, estado, eventos: r.eventos });
  }
  const eventos = fotogramas.flatMap((f) =>
    f.eventos.map((e) => ({ ...e, t: f.t })),
  );
  return { final: estado, fotogramas, eventos };
}

const detenido = () =>
  estadoInstantaneo(objetivo({ modo: 'detenido' }), geo, 0);
const sonandoEn = (progreso: number) =>
  estadoInstantaneo(objetivo({ progreso }), geo, 0);

describe('plato', () => {
  it('acelera con inercia hasta 33⅓ rpm sin pasarse', () => {
    const { fotogramas } = simular(
      detenido(),
      objetivo({ aterrizaje: { id: 1, pendiente: true } }),
      3,
    );
    const a = (t: number) =>
      fotogramas[Math.round(t / PASO) - 1]!.estado.velocidad;
    expect(a(0.2)).toBeLessThan(0.5 * VPS);
    expect(a(1.2)).toBeGreaterThan(0.95 * VPS);
    expect(
      Math.max(...fotogramas.map((f) => f.estado.velocidad)),
    ).toBeLessThanOrEqual(VPS);
  });

  it('en pausa sigue girando y frena solo tras 2 minutos', () => {
    const pausa = objetivo({ modo: 'pausa', pausadoDesde: 1_000_000 });
    const corta = simular(sonandoEn(0.4), pausa, 2);
    expect(corta.final.velocidad).toBe(VPS);

    const larga = simular(
      corta.final,
      pausa,
      3,
      1_000_000 + PAUSA_MAXIMA_MS + 1,
    );
    expect(larga.final.velocidad).toBe(0);
  });

  it('al final de la cola frena hasta parar', () => {
    const { fotogramas, final } = simular(
      sonandoEn(1),
      objetivo({ modo: 'detenido', progreso: 1 }),
      4,
    );
    expect(fotogramas[29]!.estado.velocidad).toBeGreaterThan(0.2 * VPS); // sigue girando a los 0,5 s
    expect(final.velocidad).toBe(0);
  });
});

describe('brazo', () => {
  it('al dar play: se levanta, viaja, baja con el plato a velocidad y entonces avisa', () => {
    const { fotogramas, eventos, final } = simular(
      detenido(),
      objetivo({ aterrizaje: { id: 1, pendiente: true } }),
      4,
    );
    // No gira hasta estar arriba.
    for (const f of fotogramas) {
      if (f.estado.brazo.angulo > 0) expect(f.estado.brazo.elevacion).toBe(1);
      if (f.estado.brazo.angulo > 0) break;
    }
    expect(eventos).toHaveLength(1);
    const [aterrizaje] = eventos;
    expect(aterrizaje).toMatchObject({ tipo: 'aguja-abajo', aterrizajeId: 1 });
    expect(aterrizaje!.t).toBeGreaterThan(0.8);
    expect(aterrizaje!.t).toBeLessThan(2.5);
    const enElAterrizaje = fotogramas.find((f) => f.eventos.length)!.estado;
    expect(enElAterrizaje.velocidad).toBeGreaterThanOrEqual(0.95 * VPS);
    expect(final.brazo.angulo).toBeCloseTo(g12.anguloInicio, 5);
    expect(final.brazo.elevacion).toBe(0);
  });

  it('sigue el surco sin levantarse mientras avanza la canción', () => {
    const { fotogramas, eventos } = simular(
      sonandoEn(0.5),
      (t) => objetivo({ progreso: 0.5 + t / 100 }),
      1,
    );
    expect(eventos).toHaveLength(0);
    for (const f of fotogramas) expect(f.estado.brazo.elevacion).toBe(0);
    expect(fotogramas.at(-1)!.estado.brazo.angulo).toBeCloseTo(
      g12.anguloParaProgreso(0.51),
      5,
    );
  });

  it('en pausa se levanta en el mismo sitio y al reanudar baja ahí', () => {
    const angulo = g12.anguloParaProgreso(0.4);
    const pausa = simular(
      sonandoEn(0.4),
      objetivo({ modo: 'pausa', progreso: 0.4, pausadoDesde: 1_000_000 }),
      1,
    );
    expect(pausa.final.brazo).toMatchObject({ elevacion: 1 });
    expect(pausa.final.brazo.angulo).toBeCloseTo(angulo, 5);

    const sigue = simular(
      pausa.final,
      objetivo({ progreso: 0.4, aterrizaje: { id: 1, pendiente: true } }),
      1,
    );
    expect(sigue.eventos).toEqual([
      expect.objectContaining({ aterrizajeId: 1 }),
    ]);
    expect(sigue.final.brazo.angulo).toBeCloseTo(angulo, 5);
  });

  it('en un salto largo se levanta, viaja y baja en el punto nuevo', () => {
    const { fotogramas, eventos, final } = simular(
      sonandoEn(0.2),
      objetivo({ progreso: 0.8, aterrizaje: { id: 2, pendiente: true } }),
      3,
    );
    expect(Math.max(...fotogramas.map((f) => f.estado.brazo.elevacion))).toBe(
      1,
    );
    expect(eventos).toEqual([expect.objectContaining({ aterrizajeId: 2 })]);
    expect(final.brazo.angulo).toBeCloseTo(g12.anguloParaProgreso(0.8), 5);
  });

  it('si el reproductor pide aterrizar con la aguja ya apoyada, hace el ciclo completo', () => {
    const { fotogramas, eventos } = simular(
      sonandoEn(0.3),
      objetivo({ progreso: 0.3, aterrizaje: { id: 3, pendiente: true } }),
      2,
    );
    expect(Math.max(...fotogramas.map((f) => f.estado.brazo.elevacion))).toBe(
      1,
    );
    expect(eventos).toEqual([expect.objectContaining({ aterrizajeId: 3 })]);
  });

  it('al terminar la cola vuelve a su soporte sin avisar de aterrizaje', () => {
    const { final, eventos } = simular(
      sonandoEn(1),
      objetivo({ modo: 'detenido', progreso: 1 }),
      4,
    );
    expect(final.brazo).toMatchObject({ angulo: 0, elevacion: 0 });
    expect(eventos).toHaveLength(0);
  });

  it('mientras se arrastra, el brazo sigue al dedo levantado', () => {
    const { final } = simular(
      sonandoEn(0.2),
      objetivo({ progreso: 0.2, arrastre: 30 }),
      0.5,
    );
    expect(final.brazo).toMatchObject({ angulo: 30, elevacion: 1 });
  });
});

describe('cambio de canción', () => {
  const cambiarA = (id: string, aterrizaje: number) =>
    objetivo({
      discoId: id,
      progreso: 0,
      aterrizaje: { id: aterrizaje, pendiente: true },
    });

  it('el disco entra en su funda con la aguja fuera, el plato sigue girando y la aguja baja en el nuevo', () => {
    const { fotogramas, eventos, final } = simular(
      sonandoEn(0.5),
      cambiarA('b', 4),
      5,
    );
    let vioElCambio = false;
    for (const { estado } of fotogramas) {
      const { disco } = posicionesCambio(estado.disco.cambio);
      if (disco > 0) {
        vioElCambio = true;
        expect(g12.sobreElDisco(estado.brazo.angulo)).toBe(false);
      }
      expect(estado.velocidad).toBeGreaterThan(0.9 * VPS);
      if (estado.disco.cambio !== null && estado.disco.cambio < 0.5)
        expect(estado.disco.id).toBe('a');
    }
    expect(vioElCambio).toBe(true);
    expect(final.disco).toMatchObject({ id: 'b', cambio: null });
    expect(eventos).toEqual([expect.objectContaining({ aterrizajeId: 4 })]);
    // Unos 2 segundos desde que se pide la canción hasta que suena (decidido el 20 de diciembre de 2026).
    expect(eventos[0]!.t).toBeLessThan(2.2);
    // Entre canciones el brazo no vuelve a su soporte: espera levantado junto al disco.
    const masAfuera = Math.min(...fotogramas.map((f) => f.estado.brazo.angulo));
    expect(masAfuera).toBeGreaterThan(g12.anguloBordeDisco - 2);
    expect(final.brazo.angulo).toBeCloseTo(g12.anguloInicio, 5);
  });

  it('si pasan varias canciones rápido, se acorta y nunca hace esperar más que un cambio normal', () => {
    const normal = simular(sonandoEn(0.5), cambiarA('b', 4), 5).eventos[0]!.t;

    const rapido = simular(
      sonandoEn(0.5),
      (t) =>
        t < 0.4
          ? cambiarA('b', 4)
          : t < 0.8
            ? cambiarA('c', 5)
            : cambiarA('d', 6),
      6,
    );
    const ultimo = rapido.eventos.find((e) => e.aterrizajeId === 6)!;
    expect(ultimo.t - 0.8).toBeLessThan(normal);
    expect(rapido.final.disco.id).toBe('d');
    // No aterriza en las canciones que se saltaron.
    expect(rapido.eventos.map((e) => e.aterrizajeId)).toEqual([6]);
  });
});

describe('posicionesCambio', () => {
  it('sin cambio, la funda no se ve y el disco está en el plato', () => {
    expect(posicionesCambio(null)).toEqual({
      funda: 1,
      disco: 0,
      fundaVisible: false,
    });
  });

  it('el disco entra en la funda junto al plato y a mitad del cambio ya está fuera de escena', () => {
    expect(posicionesCambio(1.5 / 6).funda).toBe(0);
    expect(posicionesCambio(1.5 / 6).disco).toBeCloseTo(0.5, 5);
    expect(posicionesCambio(0.5)).toMatchObject({ funda: 1, disco: 1 });
    expect(posicionesCambio(4.5 / 6).funda).toBe(0);
    expect(posicionesCambio(4.5 / 6).disco).toBeCloseTo(0.5, 5);
  });
});

describe('varias canciones en un mismo disco (un lanzamiento)', () => {
  // El EP de ejemplo: 44 + 45 + 38 segundos en un solo lado.
  const lado = crearLado([
    { id: 'a', duracionSegundos: 44 },
    { id: 'b', duracionSegundos: 45 },
    { id: 'c', duracionSegundos: 38 },
  ]);
  const pedir = (progreso: number, aterrizaje: number) =>
    objetivo({ progreso, aterrizaje: { id: aterrizaje, pendiente: true } });

  it('al elegir otra canción del mismo disco: no cambia el disco, el brazo va a su anillo y baja', () => {
    const destino = lado.progreso(2, 0);
    const { fotogramas, eventos, final } = simular(
      sonandoEn(lado.progreso(0, 10)),
      pedir(destino, 3),
      3,
    );
    expect(fotogramas.every((f) => f.estado.disco.cambio === null)).toBe(true);
    expect(fotogramas.some((f) => f.estado.brazo.elevacion === 1)).toBe(true);
    expect(eventos).toEqual([expect.objectContaining({ aterrizajeId: 3 })]);
    // Mucho más rápido que cambiar de disco.
    expect(eventos[0]!.t).toBeLessThan(1.2);
    expect(final.brazo.angulo).toBeCloseTo(g12.anguloParaProgreso(destino), 5);
  });

  it('al pasar de una canción a la siguiente sin tocar nada, la aguja cruza el anillo sin levantarse', () => {
    // Los últimos 2 segundos de la primera canción y los primeros 2 de la segunda.
    const progreso = (t: number) =>
      t < 2 ? lado.progreso(0, 42 + t) : lado.progreso(1, t - 2);
    const { fotogramas, eventos } = simular(
      sonandoEn(progreso(0)),
      (t) => objetivo({ progreso: progreso(t) }),
      4,
    );
    expect(fotogramas.every((f) => f.estado.brazo.elevacion === 0)).toBe(true);
    expect(eventos).toEqual([]);
    expect(fotogramas.every((f) => f.estado.disco.cambio === null)).toBe(true);
  });

  it('repetir una canción: el brazo vuelve al inicio de su anillo', () => {
    const inicio = lado.progreso(1, 0);
    const { eventos, final } = simular(
      sonandoEn(lado.progreso(1, 40)),
      pedir(inicio, 7),
      3,
    );
    expect(eventos).toEqual([expect.objectContaining({ aterrizajeId: 7 })]);
    expect(final.brazo.angulo).toBeCloseTo(g12.anguloParaProgreso(inicio), 5);
  });

  it('una cola mezclada: solo cambia el disco cuando cambia el lanzamiento', () => {
    const { fotogramas, final } = simular(
      sonandoEn(lado.progreso(0, 10)),
      (t) =>
        t < 2
          ? pedir(lado.progreso(2, 0), 1) // otra canción del mismo EP
          : objetivo({
              discoId: 'otro-ep',
              progreso: 0.5, // una canción a mitad de otro disco
              aterrizaje: { id: 2, pendiente: true },
            }),
      6,
    );
    const cambios = fotogramas.filter(
      (f, i) =>
        f.estado.disco.cambio !== null &&
        fotogramas[i - 1]?.estado.disco.cambio === null,
    );
    expect(
      fotogramas.slice(0, 115).every((f) => f.estado.disco.cambio === null),
    ).toBe(true);
    expect(cambios).toHaveLength(1);
    expect(final.disco.id).toBe('otro-ep');
    // La aguja va directo a esa canción, no al inicio del lado.
    expect(final.brazo.angulo).toBeCloseTo(g12.anguloParaProgreso(0.5), 5);
  });
});

describe('discos de 7 pulgadas (sencillos)', () => {
  const sencillo = (cambios: Partial<Objetivo> = {}) =>
    objetivo({ discoId: 's', formato: '7', ...cambios });

  it('el plato gira a 45 rpm con un sencillo', () => {
    const { final } = simular(detenido(), sencillo(), 4);
    expect(final.velocidad * 60).toBeCloseTo(45, 3);
  });

  it('del EP al sencillo: el brazo espera fuera de los dos discos, el plato sube a 45 y la aguja baja al inicio del sencillo', () => {
    const { fotogramas, eventos, final } = simular(
      sonandoEn(0.5),
      sencillo({ aterrizaje: { id: 9, pendiente: true } }),
      5,
    );
    for (const { estado } of fotogramas) {
      if (posicionesCambio(estado.disco.cambio).disco > 0) {
        expect(estado.brazo.angulo).toBeLessThanOrEqual(
          Math.min(g12.anguloBordeDisco, g7.anguloBordeDisco),
        );
      }
    }
    expect(final.disco).toMatchObject({ id: 's', formato: '7', cambio: null });
    expect(final.velocidad * 60).toBeCloseTo(45, 2);
    expect(eventos).toEqual([expect.objectContaining({ aterrizajeId: 9 })]);
    expect(final.brazo.angulo).toBeCloseTo(g7.anguloInicio, 5);
  });

  it('al abrir el reproductor con un sencillo, todo queda acomodado en 7 pulgadas', () => {
    const e = estadoInstantaneo(sencillo({ progreso: 0.5 }), geo, 0);
    expect(e.disco.formato).toBe('7');
    expect(e.velocidad * 60).toBeCloseTo(45, 5);
    expect(e.brazo.angulo).toBeCloseTo(g7.anguloParaProgreso(0.5), 5);
  });
});
