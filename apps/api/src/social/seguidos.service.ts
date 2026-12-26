import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq } from 'drizzle-orm';
import { MAXIMO_MARCAS, type ResumenArtista } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { seguidos } from './tablas.js';

@Injectable()
export class SeguidosService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
  ) {}

  async ids(usuarioId: string): Promise<string[]> {
    const filas = await this.db
      .select({ id: seguidos.artistaId })
      .from(seguidos)
      .where(eq(seguidos.usuarioId, usuarioId))
      .orderBy(desc(seguidos.desde))
      .limit(MAXIMO_MARCAS);
    return filas.map((f) => f.id);
  }

  async listar(usuarioId: string): Promise<ResumenArtista[]> {
    const ids = await this.ids(usuarioId);
    const resumenes = await this.catalogo.resumenes(ids);
    return ids.flatMap((id) => resumenes.get(id) ?? []);
  }

  async proximasFechas(usuarioId: string) {
    return this.catalogo.proximasFechas(await this.ids(usuarioId), 5);
  }

  async seguidores(artistaId: string): Promise<number> {
    const [fila] = await this.db
      .select({ n: count() })
      .from(seguidos)
      .where(eq(seguidos.artistaId, artistaId));
    return fila?.n ?? 0;
  }

  async seguir(usuarioId: string, artistaId: string): Promise<void> {
    if (!(await this.catalogo.resumenes([artistaId])).has(artistaId))
      throw new NotFoundException('No encontramos este artista.');
    const [total] = await this.db
      .select({ n: count() })
      .from(seguidos)
      .where(eq(seguidos.usuarioId, usuarioId));
    if ((total?.n ?? 0) >= MAXIMO_MARCAS)
      throw new ConflictException('Llegaste al máximo de artistas seguidos.');
    await this.db
      .insert(seguidos)
      .values({ usuarioId, artistaId })
      .onConflictDoNothing();
  }

  async dejar(usuarioId: string, artistaId: string): Promise<void> {
    await this.db
      .delete(seguidos)
      .where(
        and(
          eq(seguidos.usuarioId, usuarioId),
          eq(seguidos.artistaId, artistaId),
        ),
      );
  }
}
