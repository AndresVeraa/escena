import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { hoyEnColombia } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { metricas } from './tablas.js';

export type TipoMetrica = (typeof metricas.$inferSelect)['tipo'];
/** AAAA-MM-DD de hace tantos días, en Colombia. */
export const diaHace = (dias: number): string =>
  hoyEnColombia(new Date(Date.now() - dias * 24 * 60 * 60_000));

const suma = sql<number>`coalesce(sum(${metricas.cantidad}), 0)::int`;

/** Dueño de las cuentas por día. No conoce a los demás módulos: todos pueden preguntarle. */
@Injectable()
export class MetricasService {
  constructor(@Inject(BASE_DATOS) private readonly db: BaseDatos) {}

  async sumar(
    artistaId: string,
    tipo: TipoMetrica,
    objeto: string,
  ): Promise<void> {
    await this.db
      .insert(metricas)
      .values({ artistaId, tipo, objeto, dia: hoyEnColombia(), cantidad: 1 })
      .onConflictDoUpdate({
        target: [
          metricas.artistaId,
          metricas.tipo,
          metricas.objeto,
          metricas.dia,
        ],
        set: { cantidad: sql`${metricas.cantidad} + 1` },
      });
  }

  /** Escuchas de siempre, por canción. */
  async escuchas(
    cancionesIds: readonly string[],
  ): Promise<Map<string, number>> {
    if (cancionesIds.length === 0) return new Map();
    const filas = await this.db
      .select({ id: metricas.objeto, n: suma })
      .from(metricas)
      .where(
        and(
          eq(metricas.tipo, 'escucha'),
          inArray(metricas.objeto, [...cancionesIds]),
        ),
      )
      .groupBy(metricas.objeto);
    return new Map(filas.map((f) => [f.id, f.n]));
  }

  /** Total de un tipo entre dos días (el segundo no se incluye). */
  async total(
    artistaId: string,
    tipo: TipoMetrica,
    desde: string | null,
    hasta?: string,
  ): Promise<number> {
    const [fila] = await this.db
      .select({ n: suma })
      .from(metricas)
      .where(this.entre(artistaId, tipo, desde, hasta));
    return fila?.n ?? 0;
  }

  private entre(
    artistaId: string,
    tipo: TipoMetrica,
    desde: string | null,
    hasta?: string,
  ) {
    return and(
      eq(metricas.artistaId, artistaId),
      eq(metricas.tipo, tipo),
      desde ? gte(metricas.dia, desde) : undefined,
      hasta ? lt(metricas.dia, hasta) : undefined,
    );
  }

  porObjeto(
    artistaId: string,
    tipo: TipoMetrica,
    desde: string | null,
    maximo: number,
  ) {
    return this.db
      .select({ objeto: metricas.objeto, n: suma })
      .from(metricas)
      .where(this.entre(artistaId, tipo, desde))
      .groupBy(metricas.objeto)
      .orderBy(desc(suma))
      .limit(maximo);
  }

  /** Escuchas agrupadas por día o por mes. */
  porFecha(artistaId: string, desde: string | null, porMes: boolean) {
    const grupo = porMes
      ? sql<string>`to_char(${metricas.dia}, 'YYYY-MM-01')`
      : sql<string>`${metricas.dia}::text`;
    return this.db
      .select({ desde: grupo.as('grupo'), escuchas: suma })
      .from(metricas)
      .where(this.entre(artistaId, 'escucha', desde))
      .groupBy(sql`grupo`)
      .orderBy(sql`grupo`);
  }

  /** Las canciones con más escuchas desde un día, de cualquier artista. */
  async masEscuchadas(desde: string, maximo: number): Promise<string[]> {
    const filas = await this.db
      .select({ id: metricas.objeto })
      .from(metricas)
      .where(and(eq(metricas.tipo, 'escucha'), gte(metricas.dia, desde)))
      .groupBy(metricas.objeto)
      .orderBy(desc(suma), metricas.objeto)
      .limit(maximo);
    return filas.map((f) => f.id);
  }
}

@Global()
@Module({ providers: [MetricasService], exports: [MetricasService] })
export class MetricasModule {}
