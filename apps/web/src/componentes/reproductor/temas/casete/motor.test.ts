import { describe, expect, it } from 'vitest';
import type { EventoTema } from '../contrato';
import {
  avanzar,
  estadoInstantaneo,
  posicionesCambio,
  type EstadoCasete,
  type GeometriaCasete,
  type Objetivo,
} from './motor';

const geo: GeometriaCasete = {
  rollos: { normal: { eje: 0.45, lleno: 1 }, corto: { eje: 0.45, lleno: 0.7 } },
};
const DT = 1 / 60;
const AHORA = 1_000_000;

// El EP de ejemplo: 44 + 45 + 38 = 127 segundos en un solo lado.
const LADO = 127;
const inicio = (segundos: number) => segundos / LADO;

const objetivo = (cambios: Partial<Objetivo> = {}): Objetivo => ({
  modo: 'sonando',
  soporteId: 'ep',
  lado: 0,
  progreso: 0,
  pausadoDesde: null,
  espera: { id: 0, pendiente: false },
  formato: 'normal',
  duracionLado: LADO,
  duracionCinta: LADO,
  nivel: null,
  ...cambios,
});

type Fotograma = { t: number; estado: EstadoCasete; eventos: EventoTema[] };

/** Corre el motor `segundos` con un objetivo (o uno que cambia con el tiempo). */
function simular(
  desde: EstadoCasete,
  o: Objetivo | ((t: number) => Objetivo),
  segundos: number,
) {
  let estado = desde;
  const fotogramas: Fotograma[] = [];
  for (let i = 1; i <= Math.round(segundos / DT); i++) {
    const t = i * DT;
    const r = avanzar(
      estado,
      typeof o === 'function' ? o(t) : o,
      DT,
      AHORA + t * 1000,
      geo,
    );
    estado = r.estado;
    fotogramas.push({ t, estado, eventos: r.eventos });
  }
  const eventos = fotogramas.flatMap((f) =>
    f.eventos.map((e) => ({ ...e, t: f.t })),
  );
  return { final: estado, fotogramas, eventos };
}

const listos = (eventos: (EventoTema & { t: number })[]) =>
  eventos.filter((e) => e.tipo === 'listo');
const sonidos = (eventos: (EventoTema & { t: number })[]) =>
  eventos.filter((e) => e.tipo === 'sonido');

describe('estado acomodado', () => {
  it('sonando: "reproducir" hundida y la cinta en su punto', () => {
    const e = estadoInstantaneo(objetivo({ progreso: inicio(44) }), geo, AHORA);
    expect(e.teclas.reproducir).toBe(1);
    expect(e.teclas.pausa).toBe(0);
    expect(e.x).toBeCloseTo(44 / LADO);
  });

  it('en pausa quedan hundidas "reproducir" y "pausa"', () => {
    const e = estadoInstantaneo(objetivo({ modo: 'pausa' }), geo, AHORA);
    expect(e.teclas).toMatchObject({ reproducir: 1, pausa: 1, adelantar: 0 });
  });

  it('el lado B empieza con la cinta del lado derecho', () => {
    const e = estadoInstantaneo(objetivo({ lado: 1 }), geo, AHORA);
    expect(e.x).toBe(1);
  });
});

describe('sonando', () => {
  it('la cinta sigue a la música y los carretes giran contra el reloj', () => {
    const desde = estadoInstantaneo(objetivo(), geo, AHORA);
    const { final, eventos } = simular(
      desde,
      (t) => objetivo({ progreso: t / LADO }),
      0.25,
    );
    expect(final.x).toBeCloseTo(0.25 / LADO, 3);
    expect(final.bobinado).toBeNull();
    expect(eventos).toHaveLength(0);
    // Al inicio, el carrete derecho (vacío) gira más rápido que el izquierdo (lleno).
    // (En 0,25 s ninguno alcanza a dar una vuelta: los ángulos no se reinician.)
    const giroDerecho = -final.carretes.derecho;
    const giroIzquierdo = -final.carretes.izquierdo;
    expect(giroDerecho).toBeGreaterThan(giroIzquierdo * 2);
    expect(final.contador).toBeGreaterThan(0);
  });

  it('mientras suena, "reproducir" se queda abajo en cada fotograma', () => {
    const desde = estadoInstantaneo(objetivo(), geo, AHORA);
    const { fotogramas, eventos } = simular(
      desde,
      (t) => objetivo({ progreso: t / LADO }),
      1,
    );
    expect(fotogramas.every((f) => f.estado.teclas.reproducir === 1)).toBe(
      true,
    );
    expect(sonidos(eventos)).toHaveLength(0);
  });

  it('pasar a la canción que sigue sin saltar no hace correr la cinta', () => {
    const desde = estadoInstantaneo(
      objetivo({ progreso: inicio(43.9) }),
      geo,
      AHORA,
    );
    const { fotogramas } = simular(
      desde,
      (t) => objetivo({ progreso: inicio(43.9 + t) }),
      0.5,
    );
    expect(fotogramas.every((f) => f.estado.bobinado === null)).toBe(true);
  });
});

describe('otra canción del mismo casete', () => {
  const pedirSiguiente = (id: number, desdeSegundos: number) => {
    const desde = estadoInstantaneo(
      objetivo({ progreso: inicio(desdeSegundos) }),
      geo,
      AHORA,
    );
    return simular(
      desde,
      objetivo({ progreso: inicio(44), espera: { id, pendiente: true } }),
      3,
    );
  };

  it('"Siguiente": se hunde adelantar, la cinta corre y luego suena', () => {
    const { fotogramas, eventos, final } = pedirSiguiente(1, 10);
    const bobinando = fotogramas.filter((f) => f.estado.bobinado);
    expect(bobinando.length).toBeGreaterThan(0);
    expect(bobinando.every((f) => f.estado.bobinado === 'adelantar')).toBe(
      true,
    );
    expect(fotogramas.some((f) => f.estado.teclas.adelantar === 1)).toBe(true);
    // Mientras adelanta, "reproducir" sube.
    expect(Math.min(...bobinando.map((f) => f.estado.teclas.reproducir))).toBe(
      0,
    );
    const [listo] = listos(eventos);
    expect(listo).toMatchObject({ esperaId: 1 });
    // Tecla, cinta corriendo y reproducir: bastante menos que el tope de 2 segundos.
    expect(listo!.t).toBeLessThan(1.3);
    expect(final.x).toBeCloseTo(44 / LADO, 5);
    expect(final.teclas).toMatchObject({ adelantar: 0, reproducir: 1 });
  });

  it('los carretes giran mucho más rápido que al sonar', () => {
    const { fotogramas } = pedirSiguiente(1, 10);
    const masRapido = Math.max(
      ...fotogramas.map((f, i) =>
        i === 0
          ? 0
          : Math.abs(
              f.estado.carretes.derecho -
                fotogramas[i - 1]!.estado.carretes.derecho,
            ),
      ),
    );
    const sonando = (1.1 * 360 * DT) / 1; // eje vacío al sonar, con margen
    expect(masRapido).toBeGreaterThan(sonando * 3);
  });

  it('"Anterior": se hunde retroceder y el contador baja', () => {
    const desde = estadoInstantaneo(
      objetivo({ progreso: inicio(80) }),
      geo,
      AHORA,
    );
    const { fotogramas, final } = simular(
      desde,
      objetivo({ progreso: inicio(44), espera: { id: 2, pendiente: true } }),
      3,
    );
    expect(fotogramas.some((f) => f.estado.bobinado === 'retroceder')).toBe(
      true,
    );
    expect(final.contador).toBeLessThan(desde.contador);
  });

  it('la tecla suena al hundirse y la cinta suena mientras corre', () => {
    const { eventos } = pedirSiguiente(1, 10);
    expect(sonidos(eventos).length).toBeGreaterThanOrEqual(2); // adelantar y reproducir
  });

  it('el reproductor no recibe "listo" dos veces por la misma espera', () => {
    const { eventos } = pedirSiguiente(4, 10);
    expect(listos(eventos)).toHaveLength(1);
  });
});

describe('cambio de casete', () => {
  it('expulsa el casete, entra el otro ya en su canción y suena antes de 2 s', () => {
    const desde = estadoInstantaneo(objetivo(), geo, AHORA);
    const pedido = objetivo({
      soporteId: 'otro',
      progreso: 0.5,
      espera: { id: 3, pendiente: true },
    });
    const { fotogramas, eventos, final } = simular(desde, pedido, 3);
    expect(fotogramas[2]!.estado.teclas.expulsar).toBeGreaterThan(0);
    // Mientras el casete está fuera, la puerta está abierta.
    const fuera = fotogramas.find(
      (f) => posicionesCambio(f.estado.casete.cambio).casete > 0.9,
    );
    expect(posicionesCambio(fuera!.estado.casete.cambio).puerta).toBe(1);
    // Nunca adelanta: el casete llega en el punto de su canción.
    expect(fotogramas.every((f) => f.estado.bobinado === null)).toBe(true);
    const [listo] = listos(eventos);
    expect(listo!.t).toBeLessThan(2);
    expect(final.casete.id).toBe('otro');
    expect(final.x).toBeCloseTo(0.5);
  });

  it('la puerta se abre con el casete adentro, que sale un poco con ella', () => {
    const abriendo = posicionesCambio(0.2);
    expect(abriendo.puerta).toBeGreaterThan(0.5);
    expect(abriendo.casete).toBeGreaterThan(0);
    expect(abriendo.casete).toBeLessThan(0.15);
    // Al final la puerta se cierra con el casete nuevo en su sitio.
    expect(posicionesCambio(0.85)).toEqual({
      puerta: expect.any(Number),
      casete: 0,
    });
    expect(posicionesCambio(1).puerta).toBe(0);
  });

  it('si se pasan varios casetes seguidos, solo entra el último y más rápido', () => {
    const desde = estadoInstantaneo(objetivo(), geo, AHORA);
    const { fotogramas, eventos, final } = simular(
      desde,
      (t) =>
        objetivo({
          soporteId: t < 0.3 ? 'b' : t < 0.6 ? 'c' : 'd',
          espera: { id: t < 0.3 ? 1 : t < 0.6 ? 2 : 3, pendiente: true },
        }),
      3,
    );
    expect(final.casete.id).toBe('d');
    expect(listos(eventos).map((e) => e.esperaId)).toEqual([3]);
    expect(Math.max(...fotogramas.map((f) => f.estado.casete.prisa))).toBe(
      1.8 ** 2,
    );
  });

  it('sencillos en casete corto', () => {
    const desde = estadoInstantaneo(objetivo(), geo, AHORA);
    const { final } = simular(
      desde,
      objetivo({ soporteId: 'sencillo', formato: 'corto' }),
      2,
    );
    expect(final.casete.formato).toBe('corto');
  });
});

describe('álbum con lado A y lado B', () => {
  it('al terminar el lado A sigue en el B sin correr la cinta (auto-reverse)', () => {
    const desde = estadoInstantaneo(
      objetivo({ progreso: 0.999, duracionLado: 600, duracionCinta: 600 }),
      geo,
      AHORA,
    );
    const { final, fotogramas, eventos } = simular(
      desde,
      (t) =>
        objetivo({
          lado: 1,
          progreso: t / 600,
          duracionLado: 600,
          duracionCinta: 600,
        }),
      1,
    );
    expect(final.lado).toBe(1);
    expect(fotogramas.every((f) => f.estado.bobinado === null)).toBe(true);
    // La cinta corre al revés: los carretes giran a favor del reloj.
    expect(final.carretes.derecho).toBeGreaterThan(0);
    expect(sonidos(eventos)).toHaveLength(1); // el golpe del auto-reverse
  });

  it('un lado B más corto termina antes del final de la cinta', () => {
    const e = estadoInstantaneo(
      objetivo({
        lado: 1,
        progreso: 1,
        duracionLado: 300,
        duracionCinta: 600,
      }),
      geo,
      AHORA,
    );
    expect(e.x).toBeCloseTo(0.5);
  });
});

describe('medidores', () => {
  it('las agujas siguen el nivel de la música con inercia', () => {
    const desde = estadoInstantaneo(objetivo(), geo, AHORA);
    const { fotogramas, final } = simular(
      desde,
      objetivo({ nivel: [0.7, 0.5] }),
      0.5,
    );
    expect(fotogramas[0]!.estado.agujas[0]).toBeLessThan(0.3);
    expect(final.agujas[0]).toBeCloseTo(0.7, 2);
    expect(final.agujas[1]).toBeCloseTo(0.5, 2);
  });

  it('en pausa y mientras la cinta corre, las agujas caen a cero', () => {
    const sonando = simular(
      estadoInstantaneo(objetivo(), geo, AHORA),
      objetivo({ nivel: [0.7, 0.7] }),
      0.5,
    ).final;
    const pausa = simular(
      sonando,
      objetivo({ modo: 'pausa', nivel: [0.7, 0.7] }),
      1,
    ).final;
    expect(pausa.agujas).toEqual([0, 0]);
  });
});

describe('fin de la cola', () => {
  it('suben todas las teclas y todo queda quieto', () => {
    const desde = estadoInstantaneo(objetivo({ progreso: 1 }), geo, AHORA);
    const { final } = simular(
      desde,
      objetivo({ modo: 'detenido', progreso: 1 }),
      1,
    );
    expect(Object.values(final.teclas).every((v) => v === 0)).toBe(true);
    expect(final.quieto).toBe(true);
  });
});
