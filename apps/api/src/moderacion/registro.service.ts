import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, lt, type SQL } from 'drizzle-orm';
import type { AccionRegistrada, PaginaRegistro } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { acciones } from './tablas.js';

const POR_PAGINA = 40;

export type Quien = { usuarioId: string; nombreUsuario: string };
type Accion = {
  accion: string;
  /** Sin datos personales: esta tabla no se puede corregir ni borrar. */
  detalle?: string;
  nota?: string;
  caso?: { id: string; numero: number };
};

/** Quién hizo qué y cuándo. Solo se agrega: la base rechaza cambiar o borrar. */
@Injectable()
export class RegistroService {
  constructor(@Inject(BASE_DATOS) private readonly db: BaseDatos) {}

  /** `db`: la transacción de lo que se registra. Si el registro falla, la acción no ocurre. */
  async anotar(
    db: BaseDatos,
    quien: Quien,
    { accion, detalle = '', nota = '', caso }: Accion,
  ): Promise<void> {
    await db.insert(acciones).values({
      moderadorId: quien.usuarioId,
      moderador: quien.nombreUsuario,
      accion,
      detalle,
      nota,
      casoId: caso?.id,
      casoNumero: caso?.numero,
    });
  }

  private lista(donde: SQL | undefined, cuantas: number) {
    return this.db
      .select()
      .from(acciones)
      .where(donde)
      .orderBy(desc(acciones.id))
      .limit(cuantas);
  }

  private ver = (f: typeof acciones.$inferSelect): AccionRegistrada => ({
    id: f.id,
    fecha: f.fecha.toISOString(),
    quien: f.moderador,
    accion: f.accion,
    detalle: f.detalle,
    nota: f.nota,
    caso: f.casoNumero,
    casoId: f.casoId,
  });

  async deCaso(casoId: string): Promise<AccionRegistrada[]> {
    return (await this.lista(eq(acciones.casoId, casoId), 100)).map(this.ver);
  }

  /** `de`: solo lo que hizo esa persona. null: todo (administración). */
  async pagina(
    de: string | null,
    antes?: number,
    cuantas = POR_PAGINA,
  ): Promise<PaginaRegistro> {
    const filas = await this.lista(
      and(
        de === null ? undefined : eq(acciones.moderadorId, de),
        antes === undefined ? undefined : lt(acciones.id, antes),
      ),
      cuantas + 1,
    );
    const elementos = filas.slice(0, cuantas).map(this.ver);
    return {
      elementos,
      siguiente: filas.length > cuantas ? elementos.at(-1)!.id : null,
    };
  }
}
