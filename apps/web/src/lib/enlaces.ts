export type Trozo = { texto: string; url: string | null };

/**
 * Parte un mensaje en texto y enlaces. Solo https: lo demás se queda como texto y no se
 * puede tocar. El signo que cierra la frase no hace parte del enlace.
 */
export function partirEnlaces(texto: string): Trozo[] {
  const trozos: Trozo[] = [];
  let desde = 0;
  for (const m of texto.matchAll(/https:\/\/[^\s<>"']+/gi)) {
    const limpio = m[0].replace(/[.,;:!?)\]}»]+$/, '');
    if (!URL.canParse(limpio)) continue;
    const { username, password, hostname } = new URL(limpio);
    // https://escena.co@otro-sitio.com aparenta ser Escena: no se vuelve enlace.
    if (username || password || !hostname.includes('.')) continue;
    if (m.index > desde)
      trozos.push({ texto: texto.slice(desde, m.index), url: null });
    trozos.push({ texto: limpio, url: limpio });
    desde = m.index + limpio.length;
  }
  if (desde < texto.length)
    trozos.push({ texto: texto.slice(desde), url: null });
  return trozos;
}
