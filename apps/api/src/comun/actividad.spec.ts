import {
  Actividad,
  cuandoToca,
  RONDA_MS,
  siguiente,
  Vigia,
} from './actividad.js';
import { TareaPeriodica } from './tarea-periodica.js';

const MINUTO = 60_000;

describe('Tareas que dejan dormir la base', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-10T03:00:30Z') });
  });
  afterEach(() => vi.useRealTimers());

  const armar = (proxima: () => Date | null) => {
    const actividad = new Actividad();
    const mirar = vi.fn(async () => proxima());
    const reporte = { capturar: vi.fn() };
    const tarea = new TareaPeriodica(
      'x',
      MINUTO,
      cuandoToca(actividad, mirar),
      reporte,
    );
    tarea.arrancar();
    return { actividad, mirar, reporte, tarea };
  };

  it('sin nada pendiente mira al arrancar y en cada ronda: cinco veces en un día', async () => {
    const { mirar, tarea } = armar(() => null);
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTO);
    expect(mirar).toHaveBeenCalledTimes(5);
    await tarea.parar();
  });

  it('llega a tiempo a lo programado', async () => {
    const hora = new Date('2027-01-10T04:15:00Z');
    let visto: Date | undefined;
    const { mirar, tarea } = armar(() => (visto ? null : hora));
    mirar.mockImplementation(async () => {
      if (Date.now() >= hora.getTime()) visto ??= new Date();
      return visto ? null : hora;
    });
    await vi.advanceTimersByTimeAsync(2 * 60 * MINUTO);
    expect(visto!.getTime() - hora.getTime()).toBeLessThan(MINUTO);
    // El vistazo del arranque y el de la hora programada: ninguno más.
    expect(mirar).toHaveBeenCalledTimes(2);
    await tarea.parar();
  });

  it('si alguien cambia algo, vuelve a mirar en menos de un minuto', async () => {
    const { actividad, mirar, tarea } = armar(() => null);
    await vi.advanceTimersByTimeAsync(5 * MINUTO);
    actividad.marcar();
    await vi.advanceTimersByTimeAsync(MINUTO);
    expect(mirar).toHaveBeenCalledTimes(2);
    await tarea.parar();
  });

  it('un cambio que llega mientras mira no se pierde', async () => {
    const actividad = new Actividad();
    const vigia = new Vigia(actividad);
    await vigia.mirar(async () => {
      actividad.marcar();
      return null;
    });
    expect(vigia.toca()).toBe(true);
  });

  it('si la base falla, lo reporta e insiste', async () => {
    const { actividad, mirar, reporte, tarea } = armar(() => null);
    await vi.advanceTimersByTimeAsync(0);
    mirar.mockRejectedValue(new Error('caída'));
    actividad.marcar();
    await vi.advanceTimersByTimeAsync(3 * MINUTO);
    expect(mirar.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(reporte.capturar).toHaveBeenCalled();
    await tarea.parar();
  });

  it('las rondas caen a las 0, 6, 12 y 18 en UTC', () => {
    expect(new Date(siguiente(RONDA_MS)).toISOString()).toBe(
      '2027-01-10T06:00:00.000Z',
    );
  });
});
