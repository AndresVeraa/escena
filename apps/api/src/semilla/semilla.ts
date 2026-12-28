import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  cantidadValida,
  hoyEnColombia,
  TEXTOS_CONSENTIMIENTO_ACUDIENTE,
  TEXTOS_CONSENTIMIENTO_REGISTRO,
  VERSION_CONSENTIMIENTO_ACUDIENTE,
  VERSION_CONSENTIMIENTO_REGISTRO,
  type Rol,
} from '@escena/tipos';
import { hashPassword } from 'better-auth/crypto';
import { eq, inArray, like } from 'drizzle-orm';
import type { BaseDatos } from '../base-datos/base-datos.js';
import {
  artistas,
  canciones,
  creditos,
  fechasConciertos,
  lanzamientos,
} from '../catalogo/tablas.js';
import {
  accesos,
  acudientes,
  consentimientos,
  usuarios,
} from '../cuentas/tablas.js';
import type { Almacen } from '../archivos/almacen.js';
import {
  guardadas,
  playlists,
  playlistsCanciones,
} from '../coleccion/tablas.js';
import { casos, reportes } from '../moderacion/tablas.js';
import { avisarSeguidores } from '../social/notificaciones.service.js';
import {
  comentarios,
  notificaciones,
  publicaciones,
  reaccionesPublicaciones,
  seguidos,
} from '../social/tablas.js';
import {
  ARTISTAS_DE_EJEMPLO,
  COLECCIONES_DE_EJEMPLO,
  type ArtistaEjemplo,
} from './artistas-ejemplo.js';

import { sembrarEstudio } from './estudio-ejemplo.js';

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
  { usuario: 'artista-prueba', edad: 29, rol: 'artista' },
  { usuario: 'productor-prueba', edad: 31, rol: 'artista' },
  { usuario: 'dj-prueba', edad: 26, rol: 'artista' },
  { usuario: 'mod-prueba', edad: 34, rol: 'moderador' },
  { usuario: 'admin-prueba', edad: 38, rol: 'administrador' },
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

/** Igual desde src/ y desde dist/. */
const AUDIO = resolve(import.meta.dirname, '../../semilla/audio');
const HORA = 60 * 60 * 1000;
const hace = (horas: number) => new Date(Date.now() - horas * HORA);
/** AAAA-MM-DD de hace tantos días. */
const diaHace = (dias: number) =>
  hace(dias * 24)
    .toISOString()
    .slice(0, 10);
/** Dentro de tantos días, a las 8 de la noche en Colombia. */
const nocheEn = (dias: number) => `${diaHace(-dias)}T20:00:00-05:00`;

const claveDe = (archivo: string) => `ejemplo/${archivo}`;

async function subirAudio(almacen: Almacen): Promise<Map<string, number>> {
  const duraciones = new Map(
    Object.entries(
      JSON.parse(
        await readFile(join(AUDIO, 'duraciones.json'), 'utf8'),
      ) as Record<string, number>,
    ),
  );
  const conFlac = ARTISTAS_DE_EJEMPLO.flatMap((a) =>
    a.lanzamientos.flatMap((l) => l.canciones),
  ).filter((c) => c.sinPerdida);
  const archivos = [
    ...[...duraciones.keys()].map((n) => [`${n}.m4a`, 'audio/mp4'] as const),
    ...conFlac.map((c) => [`${c.slug}.flac`, 'audio/flac'] as const),
  ];
  for (const [archivo, tipo] of archivos)
    await almacen.guardar(
      claveDe(archivo),
      await readFile(join(AUDIO, archivo)),
      tipo,
    );
  return duraciones;
}

type Ids = Map<string, string>;

/** Artistas, música, créditos y fechas. Devuelve los ids por nombre corto. */
async function sembrarCatalogo(
  db: BaseDatos,
  personas: Ids,
  duraciones: Map<string, number>,
): Promise<{ deArtistas: Ids; deCanciones: Ids }> {
  const deArtistas: Ids = new Map();
  const deCanciones: Ids = new Map();
  const duracion = (archivo: string) => {
    const segundos = duraciones.get(archivo);
    if (!segundos) throw new Error(`Falta el audio de ejemplo ${archivo}.`);
    return segundos;
  };
  for (const artista of ARTISTAS_DE_EJEMPLO) {
    const { lanzamientos: discos, fechas, cuenta } = artista;
    const [fila] = await db
      .insert(artistas)
      .values({
        ...datosDe(artista),
        usuarioId: cuenta ? personas.get(cuenta)! : null,
      })
      .returning({ id: artistas.id });
    const artistaId = fila!.id;
    deArtistas.set(artista.slug, artistaId);
    for (const { canciones: pistas, hace: dias, ...disco } of discos) {
      if (!cantidadValida(disco.tipo, pistas.length))
        throw new Error(`"${disco.titulo}" no tiene canciones para su tipo.`);
      const [l] = await db
        .insert(lanzamientos)
        .values({
          ...disco,
          fecha: diaHace(dias),
          artistaId,
          estado: 'publicado',
          publicadoEn: hace(dias * 24),
        })
        .returning({ id: lanzamientos.id });
      const filas = await db
        .insert(canciones)
        .values(
          pistas.map((c, i) => ({
            slug: c.slug,
            titulo: c.titulo,
            historia: c.historia ?? null,
            explicito: c.explicito ?? false,
            duracionSegundos: duracion(c.slug),
            audioUrl: claveDe(`${c.slug}.m4a`),
            sinPerdidaUrl: c.sinPerdida ? claveDe(`${c.slug}.flac`) : null,
            envolventeUrl: `/demo/envolventes/${c.slug}.json`,
            orden: i + 1,
            artistaId,
            lanzamientoId: l!.id,
          })),
        )
        .returning({ id: canciones.id, slug: canciones.slug });
      for (const c of filas) deCanciones.set(c.slug, c.id);
    }
    if (fechas.length > 0)
      await db.insert(fechasConciertos).values(
        fechas.map(({ en, ...f }) => ({
          ...f,
          fecha: nocheEn(en),
          boletasUrl: null,
          estado: 'confirmada' as const,
          artistaId,
        })),
      );
  }
  // Los créditos nombran a otros artistas: van cuando ya existen todos.
  const hechoPor = ARTISTAS_DE_EJEMPLO.flatMap((a) =>
    a.lanzamientos.flatMap((l) =>
      l.canciones.flatMap((c) =>
        (c.creditos ?? []).map(({ tipo, nombre, artista, pendiente }, i) => ({
          cancionId: deCanciones.get(c.slug)!,
          orden: i + 1,
          tipo,
          nombre,
          artistaId: artista ? deArtistas.get(artista)! : null,
          estado: pendiente ? ('pendiente' as const) : ('confirmado' as const),
        })),
      ),
    ),
  );
  await db.insert(creditos).values(hechoPor);
  return { deArtistas, deCanciones };
}

const datosDe = (a: ArtistaEjemplo) => ({
  slug: a.slug,
  nombre: a.nombre,
  ciudad: a.ciudad,
  generos: a.generos,
  biografiaCorta: a.biografiaCorta,
  biografia: a.biografia,
  fundador: a.fundador,
  roles: a.roles ?? ['artista'],
  recibeFechas: a.recibeFechas ?? false,
  verificacion: 'verificado' as const,
  esEjemplo: true,
  fotoUrl: a.fotoUrl,
  colores: a.colores,
  enlaces: a.enlaces,
  botonDinamico: a.botonDinamico,
  tema: a.tema,
});

/** Seguidos, guardadas, playlists, publicaciones, comentarios y avisos. */
async function sembrarComunidad(
  db: BaseDatos,
  personas: Ids,
  { deArtistas, deCanciones }: { deArtistas: Ids; deCanciones: Ids },
  duraciones: Map<string, number>,
): Promise<void> {
  for (const {
    de,
    sigue,
    guarda,
    playlists: listas,
  } of COLECCIONES_DE_EJEMPLO) {
    const usuarioId = personas.get(de)!;
    await db.insert(seguidos).values(
      sigue.map((slug, i) => ({
        usuarioId,
        artistaId: deArtistas.get(slug)!,
        desde: hace(200 + i),
      })),
    );
    if (guarda.length)
      await db.insert(guardadas).values(
        guarda.map((slug, i) => ({
          usuarioId,
          cancionId: deCanciones.get(slug)!,
          desde: hace(20 + i),
        })),
      );
    for (const { canciones: pistas, ...lista } of listas) {
      const [fila] = await db
        .insert(playlists)
        .values({ ...lista, usuarioId })
        .returning({ id: playlists.id });
      await db.insert(playlistsCanciones).values(
        pistas.map((slug, i) => ({
          playlistId: fila!.id,
          cancionId: deCanciones.get(slug)!,
          orden: i + 1,
        })),
      );
    }
  }
  for (const artista of ARTISTAS_DE_EJEMPLO) {
    const artistaId = deArtistas.get(artista.slug)!;
    for (const p of artista.publicaciones) {
      const [fila] = await db
        .insert(publicaciones)
        .values({
          artistaId,
          fecha: hace(p.hace),
          texto: p.texto,
          fotoUrl: p.foto?.url,
          fotoDescripcion: p.foto?.descripcion,
          cancionId: p.cancion ? deCanciones.get(p.cancion)! : null,
          audioTitulo: p.nota,
          audioUrl: p.nota ? claveDe('nota-de-voz.m4a') : null,
          audioDuracion: p.nota ? duraciones.get('nota-de-voz') : null,
          exclusiva: p.exclusiva,
          explicita: p.explicita,
        })
        .returning({ id: publicaciones.id });
      const publicacionId = fila!.id;
      await avisarSeguidores(db, {
        artistaId,
        tipo: 'publicacion',
        publicacionId,
        fecha: hace(p.hace),
      });
      if (p.reacciones?.length)
        await db.insert(reaccionesPublicaciones).values(
          p.reacciones.map((u) => ({
            usuarioId: personas.get(u)!,
            publicacionId,
          })),
        );
      let cuando = p.hace;
      for (const { de, texto, respuestas = [] } of p.comentarios ?? []) {
        cuando *= 0.8;
        const [comentario] = await db
          .insert(comentarios)
          .values({
            publicacionId,
            usuarioId: personas.get(de)!,
            texto,
            fecha: hace(cuando),
          })
          .returning({ id: comentarios.id });
        for (const r of respuestas) {
          cuando *= 0.8;
          const [respuesta] = await db
            .insert(comentarios)
            .values({
              publicacionId,
              usuarioId: personas.get(r.de)!,
              respuestaA: comentario!.id,
              texto: r.texto,
              fecha: hace(cuando),
            })
            .returning({ id: comentarios.id });
          await db.insert(notificaciones).values({
            usuarioId: personas.get(de)!,
            tipo: 'respuesta',
            autorId: personas.get(r.de)!,
            publicacionId,
            comentarioId: respuesta!.id,
            fecha: hace(cuando),
          });
        }
      }
    }
    const [nuevo] = artista.lanzamientos;
    if (nuevo)
      await avisarSeguidores(db, {
        artistaId,
        tipo: 'lanzamiento',
        cancionId: deCanciones.get(nuevo.canciones[0]!.slug)!,
        detalle: nuevo.titulo,
        fecha: hace(nuevo.hace * 24),
      });
    const [fecha] = artista.fechas;
    if (fecha)
      await avisarSeguidores(db, {
        artistaId,
        tipo: 'fecha',
        detalle: fecha.lugar,
        fecha: hace(60),
      });
  }
}

async function sembrarPersona(
  db: BaseDatos,
  { usuario, edad, rol = 'fan' }: Persona,
  hash: string,
): Promise<string> {
  const esMenor = edad < 18;
  const prueba = { fecha: new Date(), ip: '127.0.0.1' };
  return db.transaction(async (tx) => {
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
    if (!esMenor) return usuarioId;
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
    return usuarioId;
  });
}

/**
 * Deja los datos de ejemplo como nuevos. No toca las cuentas que creaste a mano, pero lo
 * que esas cuentas seguían, guardaron o comentaron de los artistas de ejemplo se va con ellos.
 */
export async function sembrar(db: BaseDatos, almacen: Almacen): Promise<void> {
  const duraciones = await subirAudio(almacen);
  const hash = await hashPassword(CONTRASENA_DE_PRUEBA);
  // Todo o nada: si algo falla, quedan los datos de antes.
  await db.transaction(async (transaccion) => {
    const tx = transaccion as BaseDatos;
    // Los casos que abrieron las cuentas de prueba: al borrarlas quedarían sin quién reportó.
    await tx.delete(casos).where(
      inArray(
        casos.id,
        tx
          .select({ id: reportes.casoId })
          .from(reportes)
          .innerJoin(usuarios, eq(usuarios.id, reportes.usuarioId))
          .where(like(usuarios.email, `%@${DOMINIO}`)),
      ),
    );
    await tx.delete(usuarios).where(like(usuarios.email, `%@${DOMINIO}`));
    await tx.delete(artistas).where(
      inArray(
        artistas.slug,
        ARTISTAS_DE_EJEMPLO.map((a) => a.slug),
      ),
    );
    const personas: Ids = new Map();
    for (const persona of PERSONAS_DE_EJEMPLO)
      personas.set(persona.usuario, await sembrarPersona(tx, persona, hash));
    const catalogo = await sembrarCatalogo(tx, personas, duraciones);
    await sembrarComunidad(tx, personas, catalogo, duraciones);
    await sembrarEstudio(tx, personas, catalogo, duraciones, claveDe);
  });
}

/** Unos reportes para probar el panel de moderación. Aparte: las pruebas parten sin ninguno. */
export async function sembrarReportes(db: BaseDatos): Promise<void> {
  const gente = new Map(
    (
      await db
        .select({ id: usuarios.id, correo: usuarios.email })
        .from(usuarios)
        .where(like(usuarios.email, `%@${DOMINIO}`))
    ).map((u) => [u.correo, u.id]),
  );
  const quien = (usuario: string) => gente.get(correoDePrueba(usuario))!;
  const [comentario] = await db
    .select()
    .from(comentarios)
    .where(eq(comentarios.usuarioId, quien('oyente-luis')))
    .limit(1);
  const [cancion] = await db
    .select()
    .from(canciones)
    .where(eq(canciones.slug, 'frio-de-mayo'))
    .limit(1);
  const ejemplos = [
    comentario && {
      caso: {
        clave: `comentario:${comentario.id}:`,
        tipo: 'comentario' as const,
        objetoId: comentario.id,
        autorId: comentario.usuarioId,
        autorNombre: 'oyente-luis',
        texto: comentario.texto,
        abierto: hace(5),
      },
      motivo: 'otro' as const,
      detalle: 'Reporte de ejemplo: repite lo mismo en todas partes.',
      de: ['oyente-ana', 'artista-prueba'],
    },
    cancion && {
      caso: {
        clave: `cancion:${cancion.id}:`,
        tipo: 'cancion' as const,
        objetoId: cancion.id,
        titulo: cancion.titulo,
        abierto: hace(30),
      },
      motivo: 'derechos' as const,
      detalle: 'Reporte de ejemplo: el coro es de otra canción.',
      de: ['oyente-ana'],
    },
  ];
  for (const e of ejemplos) {
    if (!e) continue;
    const [caso] = await db
      .insert(casos)
      .values(e.caso)
      .onConflictDoNothing()
      .returning({ id: casos.id });
    if (!caso) continue;
    await db.insert(reportes).values(
      e.de.map((usuario) => ({
        casoId: caso.id,
        usuarioId: quien(usuario),
        tipo: e.caso.tipo,
        objetoId: e.caso.objetoId,
        motivo: e.motivo,
        detalle: e.detalle,
        fecha: e.caso.abierto,
      })),
    );
  }
}

/** La base es nueva, o de una versión anterior con menos artistas de ejemplo. */
export async function faltanEjemplos(db: BaseDatos): Promise<boolean> {
  const slugs = ARTISTAS_DE_EJEMPLO.map((a) => a.slug);
  const filas = await db
    .select({ id: artistas.id })
    .from(artistas)
    .where(inArray(artistas.slug, slugs));
  return filas.length < slugs.length;
}
