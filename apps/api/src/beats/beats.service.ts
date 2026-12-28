import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { and, count, desc, eq, gte, lte } from 'drizzle-orm';
import {
  TEXTOS_DERECHOS,
  type BeatPropio,
  type EditarBeat,
  type FiltrosBeats,
  type PaginaBeats,
  type PublicarBeat,
  type ResultadoAudio,
} from '@escena/tipos';
import { ALMACEN, direccionDe, type Almacen } from '../archivos/almacen.js';
import {
  archivosDe,
  sinNulos,
  type ConModeracion,
  type Moderable,
} from '../comun/moderable.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { tituloDelNombre } from '../catalogo/nombres.js';
import {
  exigirVerificado,
  PerfilService,
  type FilaArtista,
} from '../catalogo/perfil.service.js';
import { artistas } from '../catalogo/tablas.js';
import { buscarEn } from '../comun/busqueda.js';
import { MediosService, type Medio } from '../medios/medios.service.js';
import { beats } from './tablas.js';

type Fila = typeof beats.$inferSelect;
const POR_PAGINA = 18;
const MAXIMO_BEATS = 300;
const noExiste = () => new NotFoundException('No encontramos ese beat.');

@Injectable()
export class BeatsService implements OnModuleInit, ConModeracion {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
    private readonly perfiles: PerfilService,
    private readonly medios: MediosService,
  ) {}

  onModuleInit(): void {
    this.medios.alTerminar((db, m) => this.audioListo(db, m));
  }

  private async audioListo(db: BaseDatos, m: Medio): Promise<void> {
    if (m.proposito !== 'beat') return;
    const [b] = await db.select().from(beats).where(eq(beats.medioId, m.id));
    if (!b) return;
    const r = m.resultado as ResultadoAudio | null;
    await db
      .update(beats)
      .set(
        m.estado === 'lista' && r
          ? {
              estado: 'lista',
              audioUrl: this.medios.clave(m, 'alta.m4a'),
              protegida: Boolean(m.opciones.marcaVozId),
              duracionSegundos: r.duracionSegundos,
              picos: r.picos,
              bpm: b.bpm ?? r.bpm,
              tonalidad: b.tonalidad ?? r.tonalidad,
            }
          : { estado: m.estado },
      )
      .where(eq(beats.id, b.id));
  }

  private async mostrar(
    b: Fila,
    a: FilaArtista,
    usuarioId: string,
  ): Promise<BeatPropio> {
    const {
      verificacion: _v,
      fundador: _f,
      retirado: _r,
      ...creador
    } = await this.perfiles.resumenEstudio(a);
    return {
      id: b.id,
      titulo: b.titulo,
      bpm: b.bpm,
      tonalidad: b.tonalidad,
      genero: b.genero,
      ambiente: b.ambiente,
      duracionSegundos: b.duracionSegundos,
      audioUrl: b.audioUrl ? await direccionDe(this.almacen, b.audioUrl) : null,
      protegida: b.protegida,
      picos: b.picos,
      licenciarUrl:
        b.licenciarUrl ??
        (a.botonDinamico.tipo === 'licenciar' ? a.botonDinamico.url : null),
      creador,
      mio: a.usuarioId === usuarioId,
      estado: b.estado,
      error: b.estado === 'error' ? 'No pudimos procesar el archivo.' : null,
      retirado: b.oculto,
      publicado: b.publicado,
    };
  }

  /** El catálogo: solo lo publicado por creadores verificados. */
  async catalogo(f: FiltrosBeats, usuarioId: string): Promise<PaginaBeats> {
    const q = f.q ? buscarEn(beats.titulo, f.q) : undefined;
    const donde = and(
      eq(beats.publicado, true),
      eq(beats.estado, 'lista'),
      eq(beats.oculto, false),
      eq(artistas.publico, true),
      f.genero ? eq(beats.genero, f.genero) : undefined,
      f.ambiente ? eq(beats.ambiente, f.ambiente) : undefined,
      f.tonalidad ? eq(beats.tonalidad, f.tonalidad) : undefined,
      f.bpmMinimo ? gte(beats.bpm, f.bpmMinimo) : undefined,
      f.bpmMaximo ? lte(beats.bpm, f.bpmMaximo) : undefined,
      f.creador ? eq(beats.artistaId, f.creador) : undefined,
      q?.parecida,
    );
    const [total] = await this.db
      .select({ n: count() })
      .from(beats)
      .innerJoin(artistas, eq(artistas.id, beats.artistaId))
      .where(donde);
    const filas = await this.db
      .select({ b: beats, a: artistas })
      .from(beats)
      .innerJoin(artistas, eq(artistas.id, beats.artistaId))
      .where(donde)
      .orderBy(desc(beats.creado), beats.id)
      .limit(POR_PAGINA)
      .offset((f.pagina - 1) * POR_PAGINA);
    const n = total?.n ?? 0;
    return {
      // El esquema público no lleva "estado" ni "publicado": se quitan aquí.
      elementos: await Promise.all(
        filas.map(async ({ b, a }) => {
          const {
            estado: _e,
            error: _x,
            publicado: _p,
            retirado: _r,
            ...publico
          } = await this.mostrar(b, a, usuarioId);
          return publico;
        }),
      ),
      total: n,
      siguiente: f.pagina * POR_PAGINA < n ? f.pagina + 1 : null,
    };
  }

  async propios(usuarioId: string): Promise<BeatPropio[]> {
    const a = await this.perfiles.propio(usuarioId);
    const filas = await this.db
      .select()
      .from(beats)
      .where(eq(beats.artistaId, a.id))
      .orderBy(desc(beats.creado));
    return Promise.all(filas.map((b) => this.mostrar(b, a, usuarioId)));
  }

  private async propio(usuarioId: string, id: string) {
    const a = await this.perfiles.propio(usuarioId);
    const [b] = await this.db
      .select()
      .from(beats)
      .where(and(eq(beats.id, id), eq(beats.artistaId, a.id)));
    if (!b) throw noExiste();
    return { a, b };
  }

  async uno(usuarioId: string, id: string): Promise<BeatPropio> {
    const { a, b } = await this.propio(usuarioId, id);
    return this.mostrar(b, a, usuarioId);
  }

  async crear(usuarioId: string, medioId: string): Promise<BeatPropio> {
    const a = await this.perfiles.propio(usuarioId);
    const [total] = await this.db
      .select({ n: count() })
      .from(beats)
      .where(eq(beats.artistaId, a.id));
    if ((total?.n ?? 0) >= MAXIMO_BEATS)
      throw new ConflictException('Llegaste al máximo de beats.');
    const id = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [m] = await this.medios.usar(tx, usuarioId, [medioId], 'beat');
      const [b] = await tx
        .insert(beats)
        .values({
          artistaId: a.id,
          medioId,
          titulo: tituloDelNombre(m!.nombre),
        })
        .returning({ id: beats.id });
      // La marca de voz se decide al crear el beat, antes de procesarlo.
      if (a.marcaVozId) await this.medios.opciones(tx, m!, a.marcaVozId);
      else if (m!.estado === 'lista') await this.audioListo(tx, m!);
      return b!.id;
    });
    return this.uno(usuarioId, id);
  }

  /** Vuelve a hacer la muestra con la marca de voz de hoy. */
  async proteger(usuarioId: string, id: string): Promise<BeatPropio> {
    const { a, b } = await this.propio(usuarioId, id);
    if (!a.marcaVozId)
      throw new ConflictException(
        'Primero sube tu marca de voz en "Editar perfil".',
      );
    if (!b.medioId) throw noExiste();
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      await this.medios.reprocesar(tx, b.medioId!, {
        marcaVozId: a.marcaVozId,
      });
      // Mientras tanto sale del catálogo: la muestra vieja no tenía marca.
      await tx
        .update(beats)
        .set({ estado: 'pendiente' })
        .where(eq(beats.id, id));
    });
    return this.uno(usuarioId, id);
  }

  async editar(
    usuarioId: string,
    id: string,
    cambios: EditarBeat,
  ): Promise<BeatPropio> {
    await this.propio(usuarioId, id);
    await this.db.update(beats).set(cambios).where(eq(beats.id, id));
    return this.uno(usuarioId, id);
  }

  async publicar(
    usuarioId: string,
    id: string,
    { versionDerechos }: PublicarBeat,
    ip: string,
  ): Promise<BeatPropio> {
    const { a, b } = await this.propio(usuarioId, id);
    exigirVerificado(a);
    if (b.estado !== 'lista')
      throw new ConflictException(
        'Todavía estamos preparando la muestra. Espera un momento.',
      );
    await this.db
      .update(beats)
      .set({
        publicado: true,
        derechos: {
          version: versionDerechos,
          texto: TEXTOS_DERECHOS[versionDerechos],
          fecha: new Date().toISOString(),
          ip,
        },
      })
      .where(eq(beats.id, id));
    return this.uno(usuarioId, id);
  }

  async retirar(usuarioId: string, id: string): Promise<BeatPropio> {
    await this.propio(usuarioId, id);
    await this.db
      .update(beats)
      .set({ publicado: false })
      .where(eq(beats.id, id));
    return this.uno(usuarioId, id);
  }

  async borrar(usuarioId: string, id: string): Promise<void> {
    const { b } = await this.propio(usuarioId, id);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      await tx.delete(beats).where(eq(beats.id, id));
      await this.medios.soltar(tx, [b.medioId]);
    });
  }

  /** Para moderación. */
  async existePublico(id: string): Promise<boolean> {
    const [b] = await this.db
      .select({ id: beats.id })
      .from(beats)
      .where(
        and(
          eq(beats.id, id),
          eq(beats.publicado, true),
          eq(beats.oculto, false),
        ),
      );
    return b !== undefined;
  }

  async paraModerar(id: string): Promise<Moderable | null> {
    const [f] = await this.db
      .select({ b: beats, a: artistas })
      .from(beats)
      .innerJoin(artistas, eq(artistas.id, beats.artistaId))
      .where(eq(beats.id, id));
    if (!f) return null;
    return {
      autorId: f.a.usuarioId,
      titulo: `${f.b.titulo} · ${f.a.nombre}`,
      texto: f.b.licenciarUrl ?? '',
      ruta: null,
      explicito: false,
      oculto: f.b.oculto,
      archivos: archivosDe(['audio', f.b.audioUrl]),
      medios: sinNulos([f.b.medioId]),
    };
  }

  async moderar(
    db: BaseDatos,
    id: string,
    { oculto }: { oculto?: boolean },
  ): Promise<void> {
    if (oculto !== undefined)
      await db.update(beats).set({ oculto }).where(eq(beats.id, id));
  }
}
