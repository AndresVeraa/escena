/** Copia de la lista con un elemento cambiado de lugar. */
export function mover<T>(lista: T[], desde: number, hasta: number): T[] {
  const copia = [...lista];
  const [elemento] = copia.splice(desde, 1);
  if (elemento === undefined) return lista;
  copia.splice(hasta, 0, elemento);
  return copia;
}

/** Copia en orden aleatorio (Fisher-Yates). */
export function mezclar<T>(lista: T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}
