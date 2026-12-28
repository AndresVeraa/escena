import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, eq, inArray, or, sql } from 'drizzle-orm';
import {
  MAXIMO_FOTOS_PRENSA,
  type CodigoError,
  type CreadorEncontrado,
  type EditarPerfil,
  type KitPrensa,
  type MiEstudio,
  type NuevaFotoPrensa,
  type PerfilEstudio,
  type PerfilParaCreadores,
  type SolicitudCreador,
  type Verificacion,
} from '@escena/tipos';
import { ALMACEN, direccionDe, type Almacen } from '../archivos/almacen.js';
import {
  BASE_DATOS,
  esValorRepetido,
  type BaseDatos,
} from '../base-datos/base-datos.js';
import { buscarEn } from '../comun/busqueda.js';
import { MediosService } from '../medios/medios.service.js';
import { artistas, fotosPrensa } from './tablas.js';

export type FilaArtista = typeof artistas.$inferSelect;

export const DIRECCION_OCUPADA = {
  message: 'Esa dirección ya está en uso. Prueba con otra.',
  codigo: 'direccion-ocupada' satisfies CodigoError,
};

/** Nadie más que su dueño lo ve hasta que moderación lo verifique. */
export function exigirVerificado(a: Pick<FilaArtista, 'verificacion'>): void {
  if (a.verificacion !== 'verificado')
    throw new ForbiddenException({
      message:
        'Todavía estamos revisando tu perfil. Mientras tanto, puedes dejar todo listo en borrador.',
      codigo: 'sin-verificar' satisfies CodigoError,
    });
}

/** El perfil de quien crea, visto y editado desde su estudio. Siempre parte de la sesión. */
@Injectable()
export class PerfilService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
    private readonly medios: MediosService,
  ) {}

  /** El perfil que maneja esa cuenta. Es la comprobación de dueño de todo el estudio. */
  async propio(usuarioId: string): Promise<FilaArtista> {
    const [a] = await this.db
      .select()
      .from(artistas)
      .where(eq(artistas.usuarioId, usuarioId));
    if (!a) throw new ForbiddenException('Necesitas un perfil de creador.');
    return a;
  }

  async crear(
    tx: BaseDatos,
    usuarioId: string,
    s: SolicitudCreador,
    fundador: boolean,
  ): Promise<FilaArtista> {
    try {
      const [a] = await tx
        .insert(artistas)
        .values({
          usuarioId,
          slug: s.direccion,
          nombre: s.nombre,
          ciudad: s.ciudad,
          generos: s.generos,
          roles: s.roles,
          biografiaCorta: '',
          biografia: '',
          fundador,
          verificacion: fundador ? 'verificado' : 'pendiente',
          colores: { primario: '#0F3A42', secundario: '#9E4718' },
          enlaces: [],
          botonDinamico: { tipo: 'compartir' },
          recibeFechas: s.roles.includes('dj'),
        })
        .returning();
      return a!;
    } catch (e) {
      if (esValorRepetido(e, 'artistas_slug_unique'))
        throw new ConflictException(DIRECCION_OCUPADA);
      throw e;
    }
  }

  async resumenEstudio(a: FilaArtista): Promise<MiEstudio> {
    return {
      ...(await this.encontrado(a)),
      verificacion: a.verificacion,
      fundador: a.fundador,
    };
  }

  private async encontrado(a: FilaArtista): Promise<CreadorEncontrado> {
    return {
      id: a.id,
      slug: a.slug,
      nombre: a.nombre,
      roles: a.roles,
      ciudad: a.ciudad,
      fotoUrl: await direccionDe(this.almacen, a.fotoUrl),
      colores: a.colores,
    };
  }

  private async kit(a: FilaArtista): Promise<KitPrensa> {
    const fotos = await this.db
      .select()
      .from(fotosPrensa)
      .where(eq(fotosPrensa.artistaId, a.id))
      .orderBy(asc(fotosPrensa.creado));
    return {
      rider: a.rider,
      bpmMinimo: a.bpmMinimo,
      bpmMaximo: a.bpmMaximo,
      fotos: await Promise.all(
        fotos.map(async (f) => ({
          id: f.id,
          url: await direccionDe(this.almacen, f.archivo),
          descripcion: f.descripcion,
          descargable: f.descargable,
        })),
      ),
    };
  }

  async paraEditar(usuarioId: string): Promise<PerfilEstudio> {
    const a = await this.propio(usuarioId);
    return {
      ...(await this.resumenEstudio(a)),
      generos: a.generos,
      biografiaCorta: a.biografiaCorta,
      biografia: a.biografia,
      enlaces: a.enlaces,
      botonDinamico: a.botonDinamico,
      tema: a.tema,
      recibeFechas: a.recibeFechas,
      correoContacto: a.correoContacto,
      kit: await this.kit(a),
      conMarcaVoz: a.marcaVozId !== null,
    };
  }

  async editar(
    usuarioId: string,
    { fotoId, marcaVozId, ...cambios }: EditarPerfil,
  ): Promise<PerfilEstudio> {
    const a = await this.propio(usuarioId);
    const minimo =
      cambios.bpmMinimo === undefined ? a.bpmMinimo : cambios.bpmMinimo;
    const maximo =
      cambios.bpmMaximo === undefined ? a.bpmMaximo : cambios.bpmMaximo;
    if (minimo && maximo && minimo > maximo)
      throw new BadRequestException(
        'El BPM mínimo no puede ser mayor que el máximo.',
      );
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const nuevos: Partial<FilaArtista> = { ...cambios };
      if (fotoId) {
        const [m] = await this.medios.usar(tx, usuarioId, [fotoId], 'imagen', {
          listo: true,
        });
        nuevos.fotoId = m!.id;
        nuevos.fotoUrl = this.medios.clave(m!, 'imagen.webp');
        // Los colores salen de la foto, salvo que los elija a mano.
        nuevos.colores = cambios.colores ?? m!.resultado?.colores ?? a.colores;
        await this.medios.soltar(tx, [a.fotoId]);
      }
      if (marcaVozId !== undefined) {
        if (marcaVozId)
          await this.medios.usar(tx, usuarioId, [marcaVozId], 'marca-voz', {
            listo: true,
          });
        nuevos.marcaVozId = marcaVozId;
        await this.medios.soltar(tx, [a.marcaVozId]);
      }
      await tx.update(artistas).set(nuevos).where(eq(artistas.id, a.id));
    });
    return this.paraEditar(usuarioId);
  }

  async agregarFoto(usuarioId: string, f: NuevaFotoPrensa): Promise<KitPrensa> {
    const a = await this.propio(usuarioId);
    const [total] = await this.db
      .select({ n: count() })
      .from(fotosPrensa)
      .where(eq(fotosPrensa.artistaId, a.id));
    if ((total?.n ?? 0) >= MAXIMO_FOTOS_PRENSA)
      throw new ConflictException(
        `El kit de prensa lleva máximo ${MAXIMO_FOTOS_PRENSA} fotos.`,
      );
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [m] = await this.medios.usar(tx, usuarioId, [f.medioId], 'imagen', {
        listo: true,
      });
      await tx.insert(fotosPrensa).values({
        artistaId: a.id,
        medioId: m!.id,
        archivo: this.medios.clave(m!, 'imagen.webp'),
        descripcion: f.descripcion,
        descargable: f.descargable,
      });
    });
    return this.kit(a);
  }

  async quitarFoto(usuarioId: string, id: string): Promise<void> {
    const a = await this.propio(usuarioId);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [f] = await tx
        .delete(fotosPrensa)
        .where(and(eq(fotosPrensa.id, id), eq(fotosPrensa.artistaId, a.id)))
        .returning();
      if (!f) throw new NotFoundException('No encontramos esa foto.');
      await this.medios.soltar(tx, [f.medioId]);
    });
  }

  // --- Entre creadores ---

  /** El kit de prensa y lo que otro creador necesita. Un oyente no llega aquí. */
  async paraCreadores(
    slug: string,
    usuarioId: string,
  ): Promise<PerfilParaCreadores> {
    const [a] = await this.db
      .select()
      .from(artistas)
      .where(eq(artistas.slug, slug));
    const mio = a?.usuarioId === usuarioId;
    if (!a || (a.verificacion !== 'verificado' && !mio))
      throw new NotFoundException('No encontramos este perfil.');
    return {
      creador: await this.encontrado(a),
      recibeFechas: a.recibeFechas,
      kit: await this.kit(a),
      mio,
    };
  }

  /** Busca con @: por dirección o por nombre. Solo perfiles verificados. */
  async buscar(q: string): Promise<CreadorEncontrado[]> {
    const texto = q.replace(/^@/, '');
    const nombre = buscarEn(artistas.nombre, texto);
    const direccion = buscarEn(artistas.slug, texto);
    const filas = await this.db
      .select()
      .from(artistas)
      .where(
        and(
          eq(artistas.verificacion, 'verificado'),
          or(nombre.parecida, direccion.exacta),
        ),
      )
      .orderBy(sql`${direccion.exacta} desc`, nombre.orden)
      .limit(8);
    return Promise.all(filas.map((a) => this.encontrado(a)));
  }

  /** Incluye a quien espera verificación: quien recibe un mensaje debe saber de quién es. */
  async deUsuarios(
    usuariosIds: readonly string[],
  ): Promise<Map<string, CreadorEncontrado>> {
    if (usuariosIds.length === 0) return new Map();
    const filas = await this.db
      .select()
      .from(artistas)
      .where(inArray(artistas.usuarioId, [...new Set(usuariosIds)]));
    return new Map(
      await Promise.all(
        filas.map(
          async (a) => [a.usuarioId!, await this.encontrado(a)] as const,
        ),
      ),
    );
  }

  async porId(id: string): Promise<FilaArtista | null> {
    const [a] = await this.db
      .select()
      .from(artistas)
      .where(eq(artistas.id, id));
    return a ?? null;
  }

  async verificar(
    slug: string,
    verificacion: Verificacion,
  ): Promise<FilaArtista | null> {
    const [a] = await this.db
      .update(artistas)
      .set({ verificacion })
      .where(and(eq(artistas.slug, slug), eq(artistas.esEjemplo, false)))
      .returning();
    return a ?? null;
  }

  async pendientes(): Promise<FilaArtista[]> {
    return this.db
      .select()
      .from(artistas)
      .where(eq(artistas.verificacion, 'pendiente'))
      .orderBy(asc(artistas.creadoEn));
  }
}
