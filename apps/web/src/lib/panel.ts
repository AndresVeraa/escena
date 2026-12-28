// Solo se usa en el servidor: páginas de /moderacion.
import { notFound, redirect } from 'next/navigation';
import type { ZodType } from 'zod';
import { leerSesion, pedirApi } from './servidor';

/**
 * Datos del panel. Quien no es del equipo ve un 404, como si no existiera. Es comodidad:
 * la API comprueba el rol, los dos pasos y la hora de entrada en cada petición.
 */
export async function pedirPanel<T>(
  ruta: string,
  esquema: ZodType<T>,
  { soloAdministracion = false } = {},
): Promise<T> {
  await exigirEquipo(soloAdministracion);
  const datos = await pedirApi(`/moderacion${ruta}`, esquema);
  // Es del equipo y tiene los dos pasos: lo único que falta es haber entrado hace poco.
  if (datos === null) redirect('/moderacion/entrar');
  return datos;
}

export async function exigirEquipo(soloAdministracion = false) {
  const { cuenta } = await leerSesion();
  if (!cuenta) redirect('/entrar?volver=/moderacion');
  if (
    !cuenta.activa ||
    !cuenta.equipo ||
    (soloAdministracion && cuenta.equipo.rol !== 'administrador')
  )
    notFound();
  if (!cuenta.equipo.dosPasos) redirect('/moderacion/dos-pasos');
  return cuenta.equipo;
}
