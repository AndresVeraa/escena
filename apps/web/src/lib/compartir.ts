/**
 * Comparte con el menú del sistema (celulares) o, si no existe, copia el enlace.
 * Devuelve el mensaje para mostrar, o null si no hace falta ninguno.
 */
export async function compartir({
  ruta,
  titulo,
  texto,
}: {
  ruta: string;
  titulo: string;
  texto?: string;
}): Promise<string | null> {
  const url = new URL(ruta, window.location.origin).toString();
  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url });
      return null;
    } catch (e) {
      // La persona cerró el menú: no es un error.
      if (e instanceof DOMException && e.name === 'AbortError') return null;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'Enlace copiado';
  } catch {
    return 'No pudimos copiar el enlace';
  }
}
