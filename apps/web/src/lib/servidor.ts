// Solo se usa en el servidor (páginas y metadatos).
import { cache } from 'react';
import { headers } from 'next/headers';
import {
  artistaPublicoSchema,
  estadoRegistroSchema,
  invitacionPropiaSchema,
  marcasSchema,
  miCuentaSchema,
  miEstudioSchema,
  paginaCancionSchema,
  playlistSchema,
  publicacionSchema,
  sinLeerSchema,
} from '@escena/tipos';
import type { ZodType } from 'zod';
import { API_URL } from '@/config/servidor';
import type { SesionInicial } from './sesion';

/**
 * Pide algo a la API en nombre de quien visita la página: con su cookie (para saber qué
 * puede ver) y su IP (para los límites de envío). null si no existe o no tiene permiso.
 * Lo que llega se valida: aunque venga de nuestra API, nada se pinta sin revisar.
 */
export async function pedirApi<T>(
  ruta: string,
  esquema: ZodType<T>,
): Promise<T | null> {
  const recibidos = await headers();
  const cookie = recibidos.get('cookie');
  const ip = recibidos.get('x-forwarded-for');
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    headers: {
      ...(cookie ? { cookie } : {}),
      // Tal como llegó, igual que el reenvío de /api: así la API cuenta un solo salto
      // (TRUST_PROXY=1) y nadie puede inventarse su IP.
      ...(ip ? { 'x-forwarded-for': ip } : {}),
    },
  });
  if ([400, 401, 403, 404].includes(respuesta.status)) return null;
  if (!respuesta.ok)
    throw new Error(
      `La API respondió ${respuesta.status} en ${ruta.split('/')[1]}`,
    );
  return esquema.parse(await respuesta.json());
}

// `cache` evita pedir lo mismo dos veces en una visita (metadatos y página).
export const buscarArtista = cache((slug: string) =>
  pedirApi(`/artistas/${encodeURIComponent(slug)}`, artistaPublicoSchema),
);
export const buscarCancion = cache((artista: string, cancion: string) =>
  pedirApi(
    `/artistas/${encodeURIComponent(artista)}/canciones/${encodeURIComponent(cancion)}`,
    paginaCancionSchema,
  ),
);
export const buscarPublicacion = cache((id: string) =>
  pedirApi(`/publicaciones/${encodeURIComponent(id)}`, publicacionSchema),
);
export const buscarPlaylist = cache((id: string) =>
  pedirApi(`/playlists/${encodeURIComponent(id)}`, playlistSchema),
);

/** Quién puede crear una cuenta hoy. */
export async function leerRegistro() {
  const r = await pedirApi('/cuentas/registro', estadoRegistroSchema);
  if (!r) throw new Error('La API no dijo si el registro está abierto');
  return r;
}

/** ¿Se registró con un código de fundador que todavía no usó? */
export async function tieneInvitacion(): Promise<boolean> {
  const r = await pedirApi('/estudio/solicitud', invitacionPropiaSchema);
  return r?.invitado ?? false;
}

/** La cuenta de quien visita, con lo que sigue y guardó. Sin sesión, vacía. */
export const leerSesion = cache(async (): Promise<SesionInicial> => {
  const vacia: SesionInicial = {
    cuenta: null,
    marcas: { artistas: [], canciones: [] },
    sinLeer: 0,
    estudio: null,
  };
  if (!(await headers()).get('cookie')) return vacia;
  try {
    const mia = await pedirApi('/cuentas/yo', miCuentaSchema);
    if (!mia) return vacia;
    // Solo lo que la interfaz necesita en todas las páginas: el correo no viaja.
    const cuenta = {
      nombreUsuario: mia.nombreUsuario,
      activa: mia.estado === 'activa',
      esMenor: mia.esMenor,
      mostrarExplicito: mia.mostrarExplicito,
      equipo:
        mia.rol === 'moderador' || mia.rol === 'administrador'
          ? { rol: mia.rol, dosPasos: mia.dosPasos }
          : null,
    };
    if (!cuenta.activa) return { ...vacia, cuenta };
    const [marcas, avisos, estudio] = await Promise.all([
      pedirApi('/coleccion/marcas', marcasSchema),
      pedirApi('/notificaciones/sin-leer', sinLeerSchema),
      mia.rol === 'artista' ? pedirApi('/estudio/yo', miEstudioSchema) : null,
    ]);
    return {
      cuenta,
      marcas: marcas ?? vacia.marcas,
      sinLeer: avisos?.sinLeer ?? 0,
      estudio,
    };
  } catch {
    // Si la API falla, las páginas que no la necesitan (privacidad) siguen abriendo.
    return vacia;
  }
});
