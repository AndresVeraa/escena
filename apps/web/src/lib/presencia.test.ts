import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUSENCIA_MS, cadaMientrasHayAlguien } from './presencia';

// Lo mínimo del navegador que usa: así no hace falta otra librería.
const pagina = new EventTarget() as EventTarget & { hidden: boolean };
const ventana = new EventTarget();

beforeEach(() => {
  vi.useFakeTimers();
  pagina.hidden = false;
  vi.stubGlobal('document', pagina);
  vi.stubGlobal('window', ventana);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('una pestaña olvidada deja de preguntar, y al volver se pone al día', () => {
  const tarea = vi.fn();
  const parar = cadaMientrasHayAlguien(30_000, tarea);
  vi.advanceTimersByTime(AUSENCIA_MS);
  expect(tarea).toHaveBeenCalledTimes(10);
  vi.advanceTimersByTime(60 * 60_000);
  expect(tarea).toHaveBeenCalledTimes(10);
  ventana.dispatchEvent(new Event('pointerdown'));
  expect(tarea).toHaveBeenCalledTimes(11);
  vi.advanceTimersByTime(30_000);
  expect(tarea).toHaveBeenCalledTimes(12);
  parar();
  vi.advanceTimersByTime(60_000);
  expect(tarea).toHaveBeenCalledTimes(12);
});

it('con la pestaña oculta no pregunta', () => {
  const tarea = vi.fn();
  const parar = cadaMientrasHayAlguien(30_000, tarea);
  pagina.hidden = true;
  vi.advanceTimersByTime(120_000);
  expect(tarea).not.toHaveBeenCalled();
  parar();
});
