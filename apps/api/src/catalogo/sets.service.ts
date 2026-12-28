import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { and, count, desc, eq } from 'drizzle-orm';
import {
  TEXTOS_DERECHOS_SET,
  type ExtrasPerfil,
  type NuevoSet,
  type ResultadoAudio,
  type SetDj,
} from '@escena/tipos';
import {
  archivosDe,
  sinNulos,
  type ConModeracion,
  type Moderable,
} from '../comun/moderable.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import type { Lector } from '../comun/acceso/lector.js';
import { MediosService, type Medio } from '../medios/medios.service.js';
import { CatalogoService } from './catalogo.service.js';
import { exigirVerificado, PerfilService } from './perfil.service.js';
import { artistas, creditos, sets } from './tablas.js';

const MAXIMO_SETS = 50;

/** Sets de DJ y producciones para otros: lo que el perfil público suma a la música. */
@Injectable()
export class SetsService implements OnModuleInit, ConModeracion {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
    private readonly perfiles: PerfilService,
    private readonly medios: MediosService,
  ) {}

  onModuleInit(): void {
    this.medios.alTerminar((db, m) => this.audioListo(db, m));
  }

  private async audioListo(db: BaseDatos, m: Medio): Promise<void> {
    if (m.proposito !== 'set') return;
    const r = m.resultado as ResultadoAudio | null;
    await db
      .update(sets)
      .set(
        m.estado === 'lista' && r
          ? {
              estado: 'lista',
              audioUrl: this.medios.clave(m, 'alta.m4a'),
              duracionSegundos: r.duracionSegundos,
              picos: r.picos,
            }
          : { estado: m.estado },
      )
      .where(eq(sets.medioId, m.id));
  }

  private async mostrar(s: typeof sets.$inferSelect): Promise<SetDj> {
    return {
      id: s.id,
      titulo: s.titulo,
      creado: s.creado.toISOString(),
      enlace: s.enlace,
      audio:
        s.estado === 'lista' && s.audioUrl
          ? await this.catalogo.audioDePublicacion(s.artistaId, {
              publicacionId: s.id,
              titulo: s.titulo,
              referencia: s.audioUrl,
              duracionSegundos: s.duracionSegundos,
              explicito: false,
            })
          : null,
      picos: s.picos,
      pistas: s.pistas,
      estado: s.estado,
      error: s.estado === 'error' ? 'No pudimos procesar el audio.' : null,
    };
  }

  private deArtista(artistaId: string) {
    return this.db
      .select()
      .from(sets)
      .where(eq(sets.artistaId, artistaId))
      .orderBy(desc(sets.creado));
  }

  async propios(usuarioId: string): Promise<SetDj[]> {
    const a = await this.perfiles.propio(usuarioId);
    return Promise.all(
      (await this.deArtista(a.id)).map((s) => this.mostrar(s)),
    );
  }

  async crear(usuarioId: string, datos: NuevoSet, ip: string): Promise<void> {
    const a = await this.perfiles.propio(usuarioId);
    exigirVerificado(a);
    if (!a.roles.includes('dj'))
      throw new ForbiddenException(
        'Los sets son para perfiles de DJ. Agrega ese rol en "Editar perfil".',
      );
    const [total] = await this.db
      .select({ n: count() })
      .from(sets)
      .where(eq(sets.artistaId, a.id));
    if ((total?.n ?? 0) >= MAXIMO_SETS)
      throw new ConflictException('Llegaste al máximo de sets.');
    if (datos.clase === 'enlace') {
      const { titulo, enlace } = datos;
      await this.db.insert(sets).values({ artistaId: a.id, titulo, enlace });
      return;
    }
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [m] = await this.medios.usar(tx, usuarioId, [datos.medioId], 'set');
      await tx.insert(sets).values({
        artistaId: a.id,
        titulo: datos.titulo,
        medioId: m!.id,
        estado: 'pendiente',
        pistas: datos.pistas,
        derechos: {
          version: datos.versionDerechos,
          texto: TEXTOS_DERECHOS_SET[datos.versionDerechos],
          fecha: new Date().toISOString(),
          ip,
        },
      });
      if (m!.estado === 'lista') await this.audioListo(tx, m!);
    });
  }

  async borrar(usuarioId: string, id: string): Promise<void> {
    const a = await this.perfiles.propio(usuarioId);
    await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      const [s] = await tx
        .delete(sets)
        .where(and(eq(sets.id, id), eq(sets.artistaId, a.id)))
        .returning();
      if (!s) throw new NotFoundException('No encontramos ese set.');
      await this.medios.soltar(tx, [s.medioId]);
    });
  }

  // --- Para moderación ---

  async existePublico(id: string): Promise<boolean> {
    const [s] = await this.db
      .select({ id: sets.id })
      .from(sets)
      .innerJoin(artistas, eq(artistas.id, sets.artistaId))
      .where(
        and(
          eq(sets.id, id),
          eq(sets.oculto, false),
          eq(sets.estado, 'lista'),
          eq(artistas.publico, true),
        ),
      );
    return s !== undefined;
  }

  async paraModerar(id: string): Promise<Moderable | null> {
    const [f] = await this.db
      .select({ s: sets, a: artistas })
      .from(sets)
      .innerJoin(artistas, eq(artistas.id, sets.artistaId))
      .where(eq(sets.id, id));
    if (!f) return null;
    const { s, a } = f;
    return {
      autorId: a.usuarioId,
      titulo: `${s.titulo} · ${a.nombre}`,
      texto: [
        s.enlace,
        ...s.pistas.map((p) => [p.titulo, p.artista].join(' · ')),
      ]
        .filter(Boolean)
        .join('\n'),
      ruta: `/${a.slug}`,
      explicito: false,
      oculto: s.oculto,
      archivos: archivosDe(['audio', s.audioUrl]),
      medios: sinNulos([s.medioId]),
    };
  }

  async moderar(
    db: BaseDatos,
    id: string,
    { oculto }: { oculto?: boolean },
  ): Promise<void> {
    if (oculto !== undefined)
      await db.update(sets).set({ oculto }).where(eq(sets.id, id));
  }

  /** Público: canciones de otros con su crédito confirmado, y sus sets. */
  async extras(slug: string, lector: Lector): Promise<ExtrasPerfil | null> {
    const [a] = await this.db
      .select({ id: artistas.id })
      .from(artistas)
      .where(and(eq(artistas.slug, slug), eq(artistas.publico, true)));
    if (!a) return null;
    const hechas = await this.db
      .selectDistinct({ id: creditos.cancionId })
      .from(creditos)
      .where(
        and(eq(creditos.artistaId, a.id), eq(creditos.estado, 'confirmado')),
      )
      .limit(100);
    const canciones = await this.catalogo.cancionesConContexto(
      hechas.map((h) => h.id),
      lector,
    );
    const publicos = (await this.deArtista(a.id)).filter(
      (s) => s.estado === 'lista' && !s.oculto,
    );
    return {
      producciones: canciones.filter((c) => c.artista.id !== a.id).slice(0, 50),
      sets: await Promise.all(publicos.map((s) => this.mostrar(s))),
    };
  }
}
