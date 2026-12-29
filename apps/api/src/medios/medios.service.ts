import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { and, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import {
  FALLOS_MEDIO,
  SALIDAS,
  TAMANO_PARTE,
  type EstadoDeMedio,
  type NuevoMedio,
  type OpcionesMedio,
  type PropositoMedio,
  type Salida,
  type Subida,
  type Trabajo,
  type TrabajoFallido,
  type TrabajoListo,
} from '@escena/tipos';
import { ALMACEN, type Almacen } from '../archivos/almacen.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Actividad, RONDA_MS, Vigia } from '../comun/actividad.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { TareaPeriodica } from '../comun/tarea-periodica.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { medios } from './tablas.js';

export type Medio = typeof medios.$inferSelect;
/** Un módulo pone al día lo suyo cuando termina un archivo, en la misma transacción. */
type AlTerminar = (db: BaseDatos, medio: Medio) => Promise<void>;

const SUBIDAS: Regla = { maximo: 150, minutos: 24 * 60 };
/** Espacio por creador, contando los originales. */
const ESPACIO_MAXIMO = 10 * 1024 ** 3;
/** El worker avisa cada minuto que sigue ahí. Si se apaga, el trabajo se libera solo. */
const RESERVA_MINUTOS = 5;
const INTENTOS_MAXIMOS = 3;
const SIN_USO_HORAS = 72;

const noExiste = () => new NotFoundException('No encontramos ese archivo.');
const perdido = () =>
  new ConflictException('Ese trabajo ya no está reservado.');
const original = (id: string) => `medios/${id}/original.bin`;

@Injectable()
export class MediosService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly oyentes: AlTerminar[] = [];
  private readonly limpieza: TareaPeriodica;
  private readonly vigia: Vigia;

  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
    @Inject(REPORTE_ERRORES) private readonly reporte: ReporteErrores,
    private readonly limites: Limites,
    actividad: Actividad,
  ) {
    this.vigia = new Vigia(actividad);
    this.limpieza = new TareaPeriodica(
      'medios',
      RONDA_MS,
      () => this.limpiar(),
      reporte,
    );
  }

  onApplicationBootstrap(): void {
    this.limpieza.arrancar();
  }
  onModuleDestroy(): Promise<void> {
    return this.limpieza.parar();
  }

  // --- Subir. Todo parte de la sesión: nadie toca los archivos de otra cuenta ---

  async crear(usuarioId: string, datos: NuevoMedio): Promise<Subida> {
    await this.limites.exigir('subir', usuarioId, SUBIDAS);
    const [uso] = await this.db
      .select({
        total: sql<string>`coalesce(sum(${medios.tamano}), 0)`,
      })
      .from(medios)
      .where(eq(medios.usuarioId, usuarioId));
    if (Number(uso?.total ?? 0) + datos.tamano > ESPACIO_MAXIMO)
      throw new ConflictException(
        'Llegaste al máximo de espacio. Borra algo que ya no uses y vuelve a intentarlo.',
      );
    const id = crypto.randomUUID();
    const subida = await this.almacen.iniciarSubida(original(id));
    const [medio] = await this.db
      .insert(medios)
      .values({ id, usuarioId, subida, ...datos })
      .returning();
    return this.estadoSubida(medio!);
  }

  private async propio(usuarioId: string, id: string): Promise<Medio> {
    const [medio] = await this.db
      .select()
      .from(medios)
      .where(and(eq(medios.id, id), eq(medios.usuarioId, usuarioId)));
    if (!medio) throw noExiste();
    return medio;
  }

  /** Para empezar o reanudar: qué partes faltan, con direcciones recién firmadas. */
  async subida(usuarioId: string, id: string): Promise<Subida> {
    return this.estadoSubida(await this.propio(usuarioId, id));
  }

  private async estadoSubida(m: Medio): Promise<Subida> {
    const totalPartes = Math.ceil(m.tamano / TAMANO_PARTE);
    const base = {
      id: m.id,
      estado: m.estado,
      tamano: m.tamano,
      tamanoParte: TAMANO_PARTE,
      totalPartes,
    };
    if (m.estado !== 'subiendo') return { ...base, faltan: [] };
    const llegaron = new Set(
      (await this.almacen.partes(original(m.id), m.subida)).map(
        (p) => p.numero,
      ),
    );
    const faltan = await Promise.all(
      Array.from({ length: totalPartes }, (_, i) => i + 1)
        .filter((n) => !llegaron.has(n))
        .map(async (numero) => ({
          numero,
          url: await this.almacen.firmarParte(
            original(m.id),
            m.subida,
            numero,
            numero < totalPartes
              ? TAMANO_PARTE
              : m.tamano - TAMANO_PARTE * (totalPartes - 1),
          ),
        })),
    );
    return { ...base, faltan };
  }

  /** Junta las partes y lo manda a procesar. Repetirlo no hace daño. */
  async completar(usuarioId: string, id: string): Promise<void> {
    const m = await this.propio(usuarioId, id);
    if (m.estado !== 'subiendo') return;
    const partes = await this.almacen.partes(original(id), m.subida);
    // El tamaño se comprueba con lo que llegó de verdad, no con lo que dijo el navegador.
    const total = partes.reduce((s, p) => s + p.tamano, 0);
    if (total !== m.tamano)
      throw new BadRequestException('Todavía faltan partes del archivo.');
    await this.almacen.completarSubida(original(id), m.subida, partes);
    await this.db
      .update(medios)
      .set({ estado: 'pendiente', actualizado: new Date() })
      .where(and(eq(medios.id, id), eq(medios.estado, 'subiendo')));
  }

  async estado(usuarioId: string, id: string): Promise<EstadoDeMedio> {
    const m = await this.propio(usuarioId, id);
    const r = m.resultado;
    const archivo: Salida = r?.clase === 'imagen' ? 'imagen.webp' : 'alta.m4a';
    return {
      id: m.id,
      estado: m.estado,
      error: m.error,
      vista:
        m.estado === 'lista'
          ? await this.almacen.firmar(this.clave(m, archivo))
          : null,
      duracionSegundos: r?.clase === 'audio' ? r.duracionSegundos : null,
      colores: r?.colores ?? null,
    };
  }

  // --- Para los módulos que usan los archivos ---

  /** Referencia de un archivo procesado, para guardar en la tabla de cada módulo. */
  clave(m: Pick<Medio, 'id' | 'version'>, archivo: Salida): string {
    return `medios/${m.id}/v${m.version}/${archivo}`;
  }
  /** null si ese archivo no se generó (por ejemplo, sin FLAC). */
  claveSi(m: Medio, archivo: Salida): string | null {
    return m.resultado?.archivos.includes(archivo)
      ? this.clave(m, archivo)
      : null;
  }

  alTerminar(oyente: AlTerminar): void {
    this.oyentes.push(oyente);
  }

  async varios(ids: readonly string[]): Promise<Map<string, Medio>> {
    if (ids.length === 0) return new Map();
    const filas = await this.db
      .select()
      .from(medios)
      .where(inArray(medios.id, [...ids]));
    return new Map(filas.map((m) => [m.id, m]));
  }

  /**
   * Comprueba que el archivo es de esa persona, que se subió para esto y que nadie lo usa,
   * y lo marca como usado. En el orden pedido.
   */
  async usar(
    db: BaseDatos,
    usuarioId: string,
    ids: readonly string[],
    proposito: PropositoMedio,
    { listo = false } = {},
  ): Promise<Medio[]> {
    const filas = await db
      .update(medios)
      .set({ enUso: true, actualizado: sql`${medios.actualizado}` })
      .where(
        and(
          inArray(medios.id, [...ids]),
          eq(medios.usuarioId, usuarioId),
          eq(medios.proposito, proposito),
          eq(medios.enUso, false),
        ),
      )
      .returning();
    if (filas.length !== ids.length) throw noExiste();
    if (listo && filas.some((m) => m.estado !== 'lista'))
      throw new ConflictException(
        'El archivo todavía se está preparando. Espera un momento.',
      );
    const porId = new Map(filas.map((m) => [m.id, m]));
    return ids.map((id) => porId.get(id)!);
  }

  /** Nadie lo usa ya: la limpieza borra sus archivos. */
  async soltar(
    db: BaseDatos,
    ids: readonly (string | null | undefined)[],
  ): Promise<void> {
    const reales = ids.filter((id): id is string => Boolean(id));
    if (reales.length === 0) return;
    await db
      .update(medios)
      .set({ enUso: false, usuarioId: null })
      .where(inArray(medios.id, reales));
  }

  /** Prueba de un caso: se conserva aunque su dueño lo borre o elimine su cuenta. */
  async retener(
    db: BaseDatos,
    ids: readonly string[],
    retenido: boolean,
  ): Promise<void> {
    if (ids.length)
      await db
        .update(medios)
        .set({ retenido })
        .where(inArray(medios.id, [...ids]));
  }

  /** Vuelve a procesar el original (recortar el silencio, cambiar la marca de voz). */
  async reprocesar(
    db: BaseDatos,
    id: string,
    opciones: OpcionesMedio,
  ): Promise<void> {
    const [fila] = await db
      .update(medios)
      .set({
        opciones: sql`${medios.opciones} || ${JSON.stringify(opciones)}::jsonb`,
        estado: 'pendiente',
        intentos: 0,
        error: null,
        actualizado: new Date(),
      })
      .where(and(eq(medios.id, id), inArray(medios.estado, ['lista', 'error'])))
      .returning({ id: medios.id });
    if (!fila)
      throw new ConflictException(
        'El archivo todavía se está preparando. Espera un momento.',
      );
  }

  /** Fija la marca de voz de un archivo recién subido, esté o no procesado. */
  async opciones(db: BaseDatos, m: Medio, marcaVozId: string): Promise<void> {
    if (m.estado === 'lista' || m.estado === 'error')
      return this.reprocesar(db, m.id, { marcaVozId });
    await db
      .update(medios)
      .set({
        opciones: { ...m.opciones, marcaVozId },
        // Si el worker ya lo tenía, su resultado (sin marca) no vale: se hace otra vez.
        ...(m.estado === 'procesando'
          ? { estado: 'pendiente' as const, version: m.version + 1 }
          : {}),
      })
      .where(eq(medios.id, m.id));
  }

  // --- Para el worker (rutas /interno, con su secreto) ---

  /**
   * El worker pregunta cada pocos segundos: si nadie ha subido nada desde la última vez,
   * se le responde sin despertar la base.
   */
  async tomarSiHay(): Promise<Trabajo | null> {
    if (!this.vigia.toca()) return null;
    const encontrado: { trabajo: Trabajo | null } = { trabajo: null };
    await this.vigia.mirar(async () => {
      encontrado.trabajo = await this.tomar();
      // Con uno en la mano puede haber más: la próxima vez se mira otra vez.
      if (encontrado.trabajo) return new Date(0);
      // Si un worker se apaga a la mitad, su trabajo se libera a esta hora.
      const [m] = await this.db
        .select({ hasta: medios.reservadoHasta })
        .from(medios)
        .where(
          and(
            eq(medios.estado, 'procesando'),
            isNotNull(medios.reservadoHasta),
          ),
        )
        .orderBy(medios.reservadoHasta)
        .limit(1);
      return m?.hasta ?? null;
    });
    return encontrado.trabajo;
  }

  async tomar(ahora = new Date()): Promise<Trabajo | null> {
    const libre = this.db
      .select({ id: medios.id })
      .from(medios)
      .where(
        or(
          eq(medios.estado, 'pendiente'),
          and(
            eq(medios.estado, 'procesando'),
            lt(medios.reservadoHasta, ahora),
          ),
        ),
      )
      .orderBy(medios.actualizado)
      .limit(1)
      .for('update', { skipLocked: true });
    // Una sola instrucción: dos workers nunca se llevan el mismo trabajo.
    const [m] = await this.db
      .update(medios)
      .set({
        estado: 'procesando',
        intentos: sql`${medios.intentos} + 1`,
        version: sql`${medios.version} + 1`,
        reservadoHasta: new Date(ahora.getTime() + RESERVA_MINUTOS * 60_000),
      })
      .where(inArray(medios.id, libre))
      .returning();
    if (!m) return null;
    if (m.intentos > INTENTOS_MAXIMOS) {
      await this.fallar(m.id, { intento: m.version, motivo: 'interno' });
      return this.tomar(ahora);
    }
    const marca = m.opciones.marcaVozId
      ? (await this.varios([m.opciones.marcaVozId])).get(m.opciones.marcaVozId)
      : undefined;
    if (m.opciones.marcaVozId && marca?.estado !== 'lista') {
      // La quitó mientras tanto: la muestra sale sin marca, y así se dice.
      m.opciones = { ...m.opciones, marcaVozId: null };
      await this.db
        .update(medios)
        .set({ opciones: m.opciones })
        .where(eq(medios.id, m.id));
    }
    const salidas = Object.fromEntries(
      await Promise.all(
        Object.entries(SALIDAS).map(async ([nombre, tipo]) => [
          nombre,
          await this.almacen.firmarEscritura(
            this.clave(m, nombre as Salida),
            tipo,
          ),
        ]),
      ),
    ) as Trabajo['salidas'];
    return {
      id: m.id,
      proposito: m.proposito,
      intento: m.version,
      tamano: m.tamano,
      opciones: m.opciones,
      original: await this.almacen.firmar(original(m.id)),
      marcaVoz:
        marca?.estado === 'lista'
          ? await this.almacen.firmar(this.clave(marca, 'alta.m4a'))
          : null,
      salidas,
    };
  }

  async terminar(
    id: string,
    { intento, resultado }: TrabajoListo,
  ): Promise<void> {
    await this.cerrarTrabajo(id, intento, { estado: 'lista', resultado });
  }

  async renovar(id: string, intento: number, ahora = new Date()) {
    const [m] = await this.db
      .update(medios)
      .set({
        reservadoHasta: new Date(ahora.getTime() + RESERVA_MINUTOS * 60_000),
      })
      .where(this.reservado(id, intento))
      .returning({ id: medios.id });
    if (!m) throw perdido();
  }

  async fallar(id: string, { intento, motivo }: TrabajoFallido): Promise<void> {
    if (motivo === 'interno') {
      // No fue culpa del archivo (se cortó la red, faltó disco): se intenta otra vez.
      const [otraVez] = await this.db
        .update(medios)
        .set({
          estado: 'pendiente',
          reservadoHasta: null,
          actualizado: new Date(),
        })
        .where(
          and(
            this.reservado(id, intento),
            lt(medios.intentos, INTENTOS_MAXIMOS),
          ),
        )
        .returning({ id: medios.id });
      if (otraVez) return;
      this.reporte.capturar(new Error('Un archivo no se pudo procesar.'), {
        metodo: 'TAREA',
        ruta: 'worker',
      });
    }
    await this.cerrarTrabajo(id, intento, {
      estado: 'error',
      error: FALLOS_MEDIO[motivo],
    });
  }

  private reservado(id: string, version: number) {
    return and(
      eq(medios.id, id),
      eq(medios.estado, 'procesando'),
      eq(medios.version, version),
    );
  }

  private async cerrarTrabajo(
    id: string,
    version: number,
    cambios: Partial<Medio>,
  ): Promise<void> {
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [m] = await tx
        .update(medios)
        .set({ ...cambios, reservadoHasta: null, actualizado: new Date() })
        .where(this.reservado(id, version))
        .returning();
      // Otro worker ya lo tomó, o la persona lo borró mientras tanto.
      if (!m) throw perdido();
      for (const oyente of this.oyentes) await oyente(tx, m);
    });
  }

  /** Borra los archivos que ya nadie usa: de cuentas borradas o subidas abandonadas. */
  async limpiar(ahora = new Date()): Promise<void> {
    const limite = new Date(ahora.getTime() - SIN_USO_HORAS * 60 * 60_000);
    const viejos = await this.db
      .select({ id: medios.id })
      .from(medios)
      .where(
        and(
          eq(medios.retenido, false),
          or(
            isNull(medios.usuarioId),
            and(eq(medios.enUso, false), lt(medios.actualizado, limite)),
          ),
        ),
      )
      .limit(200);
    for (const { id } of viejos) {
      await this.almacen.borrarCarpeta(`medios/${id}/`);
      await this.db.delete(medios).where(eq(medios.id, id));
    }
  }
}
