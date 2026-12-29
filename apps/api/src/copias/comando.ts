// Copia de seguridad de la base. Guía: docs/copias-de-seguridad.md
import { existsSync, statSync } from 'node:fs';
import { z } from 'zod';
import {
  abrirPgliteVacia,
  conPostgres,
  migrarCarpeta,
  migrarBase,
} from '../base-datos/base-datos.js';
import { direccionPostgresSchema } from '../config/entorno.js';
import { crearReporte } from '../errores/reporte.js';
import { abrir, cerrar, claveDeCopias } from './cifrado.js';
import { exportar, restaurar } from './copia.js';
import { Deposito, nombreDeCopia } from './deposito.js';

const AYUDA = `Uso:
  pnpm copias hacer              guarda una copia (lo hace Railway cada día)
  pnpm copias listar             muestra las copias guardadas
  pnpm copias probar [nombre]    la restaura en la memoria de este computador y la revisa
  pnpm copias restaurar [nombre] la pone en una base VACÍA (URL_BASE_DATOS_RESTAURAR)
Sin nombre, usa la más nueva.`;

const entornoSchema = z.object({
  CLAVE_COPIAS: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  R2_CUENTA: z.string().regex(/^[0-9a-f]{32}$/),
  COPIAS_CLAVE_ID: z.string().min(16),
  COPIAS_CLAVE_SECRETA: z.string().min(32),
  COPIAS_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
});

/** Un error que se puede mostrar tal cual: lo escribimos nosotros. */
class Explicado extends Error {}

function leer<T>(esquema: z.ZodType<T>): T {
  const r = esquema.safeParse(process.env);
  if (r.success) return r.data;
  // Solo los nombres, nunca los valores.
  throw new Explicado(
    `Faltan o no sirven estas variables: ${r.error.issues.map((i) => i.path.join('.')).join(', ')}`,
  );
}

const megas = (n: number) => `${(n / 1_048_576).toFixed(2)} MB`;
const total = (c: Record<string, number>) =>
  Object.values(c).reduce((a, b) => a + b, 0);

async function correr(accion: string, pedido?: string): Promise<string> {
  const e = leer(entornoSchema);
  const clave = claveDeCopias(e.CLAVE_COPIAS);
  const deposito = new Deposito({
    cuenta: e.R2_CUENTA,
    claveId: e.COPIAS_CLAVE_ID,
    claveSecreta: e.COPIAS_CLAVE_SECRETA,
    bucket: e.COPIAS_BUCKET,
  });
  if (accion === 'hacer') {
    const { URL_BASE_DATOS_COPIAS: url } = leer(
      z.object({ URL_BASE_DATOS_COPIAS: direccionPostgresSchema }),
    );
    const nombre = nombreDeCopia(new Date());
    const archivo = await conPostgres(url, (c) => cerrar(exportar(c), clave));
    await deposito.guardar(nombre, archivo);
    // No basta con que R2 diga que sí: se baja y se abre.
    let lineas = 0;
    for await (const _ of abrir(await deposito.leer(nombre), clave)) lineas++;
    return `Copia guardada: ${nombre} · ${megas(archivo.length)} · ${lineas} líneas.`;
  }

  const copias = await deposito.listar();
  if (accion === 'listar')
    return (
      copias.map((c) => `${c.nombre}  ${megas(c.tamano)}`).join('\n') ||
      'Todavía no hay copias.'
    );
  const nombre = pedido ?? copias[0]?.nombre;
  if (!nombre) throw new Explicado('Todavía no hay copias.');
  const lineas = abrir(await deposito.leer(nombre), clave);

  if (accion === 'probar') {
    const base = await abrirPgliteVacia();
    try {
      const { conteos } = await restaurar(lineas, base.cliente, base.migrar);
      return `${nombre} sirve: ${total(conteos)} filas en ${Object.keys(conteos).length} tablas (${conteos.usuarios ?? 0} cuentas).`;
    } finally {
      await base.cliente.close();
    }
  }
  const { URL_BASE_DATOS_RESTAURAR: url } = leer(
    z.object({ URL_BASE_DATOS_RESTAURAR: direccionPostgresSchema }),
  );
  const { conteos } = await conPostgres(url, (c) =>
    restaurar(lineas, c, (carpeta) => migrarCarpeta(c, carpeta)),
  );
  await migrarBase(url); // Los permisos del usuario de la API.
  return `Restaurada ${nombre}: ${total(conteos)} filas (${conteos.usuarios ?? 0} cuentas).`;
}

if (existsSync('.env') && statSync('.env').isFile())
  process.loadEnvFile('.env');
const [accion, nombre] = process.argv.slice(2);
if (!accion || !['hacer', 'listar', 'probar', 'restaurar'].includes(accion))
  console.log(AYUDA);
else
  try {
    console.log(await correr(accion, nombre));
  } catch (e) {
    process.exitCode = 1; // Railway marca la copia como fallida.
    // Un error de la base puede traer datos de personas: de esos, solo el código.
    const deLaBase = e instanceof Error && 'code' in e;
    console.error(
      e instanceof Explicado || (e instanceof Error && !deLaBase)
        ? e.message
        : 'No se pudo hacer.',
    );
    const { SENTRY_DSN: dsn } = process.env;
    const reporte = await crearReporte({
      NODE_ENV: 'production',
      SENTRY_DSN: dsn || undefined,
    });
    reporte.capturar(e, { metodo: 'TAREA', ruta: `copias-${accion}` });
    await new Promise((listo) => setTimeout(listo, dsn ? 2000 : 0));
  }
