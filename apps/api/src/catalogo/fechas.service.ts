import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import type { EditarFecha, FechaAgenda, NuevaFecha } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Eventos } from '../comun/eventos.js';
import { PerfilService } from './perfil.service.js';
import { fechasConciertos } from './tablas.js';

type Fila = typeof fechasConciertos.$inferSelect;
const mostrar = (f: Fila): FechaAgenda => ({
  id: f.id,
  fecha: f.fecha,
  lugar: f.lugar,
  ciudad: f.ciudad,
  boletasUrl: f.boletasUrl,
  nota: f.nota,
  confirmada: f.estado === 'confirmada',
});

/** Las fechas propias. Solo las confirmadas salen en el perfil público. */
@Injectable()
export class FechasService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly perfiles: PerfilService,
    private readonly eventos: Eventos,
  ) {}

  async listar(artistaId: string): Promise<FechaAgenda[]> {
    const filas = await this.db
      .select()
      .from(fechasConciertos)
      .where(eq(fechasConciertos.artistaId, artistaId))
      .orderBy(asc(fechasConciertos.fecha))
      .limit(500);
    return filas.map(mostrar);
  }

  async crear(usuarioId: string, f: NuevaFecha): Promise<FechaAgenda> {
    const a = await this.perfiles.propio(usuarioId);
    const { confirmada, ...datos } = f;
    const [fila] = await this.db
      .insert(fechasConciertos)
      .values({
        ...datos,
        artistaId: a.id,
        slug: crypto.randomUUID(),
        estado: confirmada ? 'confirmada' : 'por-confirmar',
      })
      .returning();
    await this.avisar(a, fila!, null);
    return mostrar(fila!);
  }

  async editar(
    usuarioId: string,
    id: string,
    { confirmada, ...datos }: EditarFecha,
  ): Promise<FechaAgenda> {
    const a = await this.perfiles.propio(usuarioId);
    const suya = and(
      eq(fechasConciertos.id, id),
      eq(fechasConciertos.artistaId, a.id),
    );
    const [antes] = await this.db.select().from(fechasConciertos).where(suya);
    if (!antes) throw new NotFoundException('No encontramos esa fecha.');
    const [fila] = await this.db
      .update(fechasConciertos)
      .set({
        ...datos,
        estado:
          confirmada === undefined
            ? antes.estado
            : confirmada
              ? 'confirmada'
              : 'por-confirmar',
      })
      .where(suya)
      .returning();
    await this.avisar(a, fila!, antes);
    return mostrar(fila!);
  }

  /** A los seguidores, la primera vez que se confirma una fecha futura. */
  private async avisar(
    a: { id: string; verificacion: string },
    fila: Fila,
    antes: Fila | null,
  ): Promise<void> {
    if (
      fila.estado === 'confirmada' &&
      antes?.estado !== 'confirmada' &&
      a.verificacion === 'verificado' &&
      Date.parse(fila.fecha) > Date.now()
    )
      await this.eventos.emitir('fecha.publicada', {
        artistaId: a.id,
        lugar: fila.lugar,
      });
  }

  async borrar(usuarioId: string, id: string): Promise<void> {
    const a = await this.perfiles.propio(usuarioId);
    const [fila] = await this.db
      .delete(fechasConciertos)
      .where(
        and(eq(fechasConciertos.id, id), eq(fechasConciertos.artistaId, a.id)),
      )
      .returning({ id: fechasConciertos.id });
    if (!fila) throw new NotFoundException('No encontramos esa fecha.');
  }
}
