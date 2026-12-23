import {
  hoyEnColombia,
  TEXTOS_CONSENTIMIENTO_ACUDIENTE,
  TEXTOS_CONSENTIMIENTO_REGISTRO,
  VERSION_CONSENTIMIENTO_ACUDIENTE,
  VERSION_CONSENTIMIENTO_REGISTRO,
  type ArtistaPublico,
  type Rol,
} from '@escena/tipos';
import { hashPassword } from 'better-auth/crypto';
import { eq, like } from 'drizzle-orm';
import type { BaseDatos } from '../base-datos/base-datos.js';
import {
  artistas,
  canciones,
  fechasConciertos,
  lanzamientos,
} from '../catalogo/tablas.js';
import {
  accesos,
  acudientes,
  consentimientos,
  usuarios,
} from '../cuentas/tablas.js';
import { ARTISTAS_DE_EJEMPLO } from './artistas-ejemplo.js';

/**
 * Datos de prueba, SOLO para desarrollo: nadie es real y los correos terminan en
 * ".test", un dominio que no existe. Todas las cuentas usan la misma contraseña.
 */
export const CONTRASENA_DE_PRUEBA = 'escena-de-prueba';
const DOMINIO = 'escena.test';

type Persona = { usuario: string; edad: number; rol?: Rol };
export const PERSONAS_DE_EJEMPLO: readonly Persona[] = [
  { usuario: 'oyente-ana', edad: 27 },
  { usuario: 'oyente-luis', edad: 61 },
  { usuario: 'oyente-menor', edad: 16 },
  { usuario: 'mod-prueba', edad: 34, rol: 'moderador' },
];

export const correoDePrueba = (usuario: string) => `${usuario}@${DOMINIO}`;

/** Una fecha de nacimiento con esa edad hoy (cumplió hace más de un mes). */
export function nacimientoParaEdad(edad: number): string {
  const fecha = new Date(`${hoyEnColombia()}T12:00:00Z`);
  fecha.setUTCDate(1);
  fecha.setUTCFullYear(fecha.getUTCFullYear() - edad);
  fecha.setUTCMonth(fecha.getUTCMonth() - 1);
  return fecha.toISOString().slice(0, 10);
}

export async function sembrarArtista(
  db: BaseDatos,
  artista: ArtistaPublico,
): Promise<void> {
  const { lanzamientos: discos, fechas, ...datos } = artista;
  await db.transaction(async (tx) => {
    await tx.delete(artistas).where(eq(artistas.slug, datos.slug));
    const [fila] = await tx
      .insert(artistas)
      .values(datos)
      .returning({ id: artistas.id });
    const artistaId = fila!.id;
    for (const { id: slug, canciones: pistas, ...disco } of discos) {
      const [l] = await tx
        .insert(lanzamientos)
        .values({ ...disco, slug, artistaId })
        .returning({ id: lanzamientos.id });
      await tx.insert(canciones).values(
        pistas.map(({ id, ...pista }, i) => ({
          ...pista,
          slug: id,
          orden: i + 1,
          artistaId,
          lanzamientoId: l!.id,
        })),
      );
    }
    if (fechas.length > 0)
      await tx
        .insert(fechasConciertos)
        .values(fechas.map(({ id, ...f }) => ({ ...f, slug: id, artistaId })));
  });
}

async function sembrarPersona(
  db: BaseDatos,
  { usuario, edad, rol = 'fan' }: Persona,
  hash: string,
): Promise<void> {
  const esMenor = edad < 18;
  const prueba = { fecha: new Date(), ip: '127.0.0.1' };
  await db.transaction(async (tx) => {
    const [fila] = await tx
      .insert(usuarios)
      .values({
        name: usuario,
        email: correoDePrueba(usuario),
        emailVerified: true,
        fechaNacimiento: nacimientoParaEdad(edad),
        rol,
        perfilPrivado: esMenor,
      })
      .returning({ id: usuarios.id });
    const usuarioId = fila!.id;
    await tx.insert(accesos).values({
      userId: usuarioId,
      accountId: usuarioId,
      providerId: 'credential',
      password: hash,
    });
    await tx.insert(consentimientos).values({
      ...prueba,
      usuarioId,
      tipo: 'registro',
      version: VERSION_CONSENTIMIENTO_REGISTRO,
      textos: {
        ...TEXTOS_CONSENTIMIENTO_REGISTRO[VERSION_CONSENTIMIENTO_REGISTRO],
      },
    });
    if (!esMenor) return;
    const acudiente = {
      nombre: 'Acudiente de Prueba',
      correo: correoDePrueba('acudiente'),
      parentesco: 'madre' as const,
    };
    await tx
      .insert(acudientes)
      .values({ ...acudiente, usuarioId, estado: 'autorizada' });
    await tx.insert(consentimientos).values({
      ...prueba,
      usuarioId,
      tipo: 'acudiente-autoriza',
      version: VERSION_CONSENTIMIENTO_ACUDIENTE,
      textos: {
        ...TEXTOS_CONSENTIMIENTO_ACUDIENTE[VERSION_CONSENTIMIENTO_ACUDIENTE],
      },
      acudiente,
    });
  });
}

/** Deja los datos de ejemplo como nuevos. No toca las cuentas que creaste a mano. */
export async function sembrar(db: BaseDatos): Promise<void> {
  for (const artista of ARTISTAS_DE_EJEMPLO) await sembrarArtista(db, artista);
  await db.delete(usuarios).where(like(usuarios.email, `%@${DOMINIO}`));
  const hash = await hashPassword(CONTRASENA_DE_PRUEBA);
  for (const persona of PERSONAS_DE_EJEMPLO)
    await sembrarPersona(db, persona, hash);
}

export async function estaVacia(db: BaseDatos): Promise<boolean> {
  const filas = await db.select({ id: artistas.id }).from(artistas).limit(1);
  return filas.length === 0;
}
