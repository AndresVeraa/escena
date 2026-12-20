/** Une clases de Tailwind y descarta las vacías: unirClases("a", condicion && "b"). */
export function unirClases(
  ...clases: Array<string | false | null | undefined>
): string {
  return clases.filter(Boolean).join(' ');
}
