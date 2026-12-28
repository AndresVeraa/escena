/** Título propuesto a partir del nombre del archivo: "02 - Calle_diez (master).wav". */
export function tituloDelNombre(nombre: string): string {
  const limpio = nombre
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replaceAll('_', ' ')
    .replace(/^\s*\d{1,2}\s*[-.)]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return limpio || 'Sin título';
}

/** El número con el que empieza el nombre, o null. */
export function ordenDelNombre(nombre: string): number | null {
  const n = /^\s*(\d{1,2})\s*[-_.) ]/.exec(nombre);
  return n ? Number(n[1]) : null;
}

/** "Entre ríos" → "entre-rios". Para la dirección escena.co/artista/cancion. */
export function slugDe(titulo: string): string {
  const slug = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  // Un borrador se reconoce por su prefijo: ningún título puede terminar pareciéndose.
  return slug && !slug.startsWith('borrador-')
    ? slug
    : `cancion-${slug}`.replace(/-$/, '');
}
