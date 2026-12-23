import { closeSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';

const estaVivo = (pid: number): boolean => {
  try {
    process.kill(pid, 0); // La señal 0 no hace nada: solo pregunta si existe.
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};

/**
 * PGlite no admite dos programas con la misma carpeta: se dañarían los datos.
 * El primero deja un archivo con su número de proceso; el segundo espera un momento
 * (la API tarda en cerrarse al reiniciar) y, si sigue ocupada, se detiene con un aviso.
 */
export async function tomarCandado(
  archivo: string,
  esperaMs = 8000,
): Promise<() => void> {
  const limite = Date.now() + esperaMs;
  for (;;) {
    try {
      const descriptor = openSync(archivo, 'wx');
      writeSync(descriptor, String(process.pid));
      closeSync(descriptor);
      return () => rmSync(archivo, { force: true });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
    let dueno = 0;
    try {
      dueno = Number(readFileSync(archivo, 'utf8'));
    } catch {
      continue; // Lo acaban de quitar.
    }
    if (dueno && !estaVivo(dueno)) {
      rmSync(archivo, { force: true }); // Quedó de un cierre brusco.
      continue;
    }
    if (Date.now() > limite) {
      throw new Error(
        `La base de datos local está en uso por otro programa (proceso ${dueno}). ` +
          'Apaga la API (Ctrl + C) y vuelve a intentarlo. ' +
          `Si estás seguro de que nadie la usa, borra ${archivo}`,
      );
    }
    await esperar(200);
  }
}
