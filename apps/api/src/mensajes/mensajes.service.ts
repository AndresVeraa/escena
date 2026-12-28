import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { and, count, desc, eq, inArray, isNull, lt, ne, or } from 'drizzle-orm';
import {
  DIAS_CUENTA_NUEVA,
  SOLICITUDES_AL_DIA,
  SOLICITUDES_AL_DIA_NUEVAS,
  type Bandeja,
  type Conversacion,
  type ConversacionCon,
  type CreadorEncontrado,
  type NuevaConversacion,
  type ResumenConversacion,
} from '@escena/tipos';
import {
  BASE_DATOS,
  esValorRepetido,
  type BaseDatos,
} from '../base-datos/base-datos.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { antesDe, cortar } from '../comun/paginas.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { SeguidosService } from '../social/seguidos.service.js';
import {
  ajustesMensajes,
  bloqueos,
  conversaciones,
  mensajes,
} from './tablas.js';

type Fila = typeof conversaciones.$inferSelect;
const POR_PAGINA = 40;
const EN_BANDEJA = 100;
const ESCRIBIR: Regla = { maximo: 60, minutos: 10 };
const UN_DIA = 24 * 60;

const noExiste = () =>
  new NotFoundException('No encontramos esa conversación.');

/**
 * Mensajes entre creadores. Tres reglas que se comprueban siempre aquí:
 * solo participa quien está en la conversación; sin seguirse mutuamente, el primer
 * mensaje es una solicitud; y a quien la envía nunca se le dice qué pasó con ella.
 */
@Injectable()
export class MensajesService implements OnModuleInit {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly perfiles: PerfilService,
    private readonly seguidos: SeguidosService,
    private readonly directorio: DirectorioService,
    private readonly limites: Limites,
    private readonly datos: DatosPersonales,
  ) {}

  onModuleInit(): void {
    this.datos.agregar((usuarioId) => this.misDatos(usuarioId));
  }

  // --- Quién con quién ---

  private otro = (c: Fila, yo: string) =>
    c.iniciadorId === yo ? c.receptorId : c.iniciadorId;

  /** 404 también si existe pero es de otras personas: no se revela. */
  private async mia(yo: string, id: string): Promise<Fila> {
    const [c] = await this.db
      .select()
      .from(conversaciones)
      .where(eq(conversaciones.id, id));
    if (
      !c ||
      (c.iniciadorId !== yo && c.receptorId !== yo) ||
      // La eliminó: para quien la recibió ya no existe.
      (c.estado === 'eliminada' && c.receptorId === yo)
    )
      throw noExiste();
    return c;
  }

  private async entre(a: string, b: string): Promise<Fila | null> {
    const [c] = await this.db
      .select()
      .from(conversaciones)
      .where(
        or(
          and(
            eq(conversaciones.iniciadorId, a),
            eq(conversaciones.receptorId, b),
          ),
          and(
            eq(conversaciones.iniciadorId, b),
            eq(conversaciones.receptorId, a),
          ),
        ),
      );
    return c ?? null;
  }

  private async bloqueo(quien: string, a: string): Promise<boolean> {
    const [fila] = await this.db
      .select({ id: bloqueos.bloqueadoId })
      .from(bloqueos)
      .where(and(eq(bloqueos.usuarioId, quien), eq(bloqueos.bloqueadoId, a)));
    return fila !== undefined;
  }

  /** El perfil al que se le escribe, con su cuenta. Los de ejemplo no tienen. */
  private async destino(yo: string, artistaId: string) {
    const a = await this.perfiles.porId(artistaId);
    if (!a?.usuarioId || a.usuarioId === yo)
      throw new NotFoundException('No puedes escribirle a este perfil.');
    // Quien espera verificación no se puede buscar, pero sí responder si escribió antes.
    if (!a.publico && !(await this.entre(yo, a.usuarioId)))
      throw new NotFoundException('No puedes escribirle a este perfil.');
    return { usuarioId: a.usuarioId, artistaId: a.id };
  }

  private async seSiguen(
    yo: string,
    otro: { usuarioId: string; artistaId: string },
  ): Promise<boolean> {
    const mio = await this.perfiles.propio(yo);
    return (
      (await this.seguidos.sigue(yo, otro.artistaId)) &&
      (await this.seguidos.sigue(otro.usuarioId, mio.id))
    );
  }

  private async recibeSolicitudes(usuarioId: string): Promise<boolean> {
    const [fila] = await this.db
      .select()
      .from(ajustesMensajes)
      .where(eq(ajustesMensajes.usuarioId, usuarioId));
    return fila?.recibirSolicitudes ?? true;
  }

  // --- Leer ---

  async bandeja(yo: string): Promise<Bandeja> {
    const filas = await this.db
      .select()
      .from(conversaciones)
      .where(
        or(
          eq(conversaciones.iniciadorId, yo),
          and(
            eq(conversaciones.receptorId, yo),
            ne(conversaciones.estado, 'eliminada'),
          ),
        ),
      )
      .orderBy(desc(conversaciones.ultimoEn))
      .limit(EN_BANDEJA);
    const misBloqueos = await this.db
      .select({ id: bloqueos.bloqueadoId })
      .from(bloqueos)
      .where(eq(bloqueos.usuarioId, yo));
    const bloqueados = new Set(misBloqueos.map((b) => b.id));
    const visibles = filas.filter((c) => !bloqueados.has(this.otro(c, yo)));
    const personas = await this.activos([
      ...visibles.map((c) => this.otro(c, yo)),
      ...bloqueados,
    ]);
    const ultimos = new Map(
      visibles.length
        ? (
            await this.db
              .selectDistinctOn([mensajes.conversacionId])
              .from(mensajes)
              .where(
                inArray(
                  mensajes.conversacionId,
                  visibles.map((c) => c.id),
                ),
              )
              .orderBy(
                mensajes.conversacionId,
                desc(mensajes.fecha),
                desc(mensajes.id),
              )
          ).map((m) => [m.conversacionId, m])
        : [],
    );
    const resumenes = visibles.flatMap((c): ResumenConversacion[] => {
      const con = personas.get(this.otro(c, yo));
      const ultimo = ultimos.get(c.id);
      if (!con || !ultimo) return [];
      const leyo = c.iniciadorId === yo ? c.leyoIniciador : c.leyoReceptor;
      return [
        {
          id: c.id,
          con,
          ultimo: {
            texto: ultimo.texto.slice(0, 140),
            fecha: ultimo.fecha.toISOString(),
            mio: ultimo.autorId === yo,
          },
          sinLeer: ultimo.autorId !== yo && (!leyo || leyo < ultimo.fecha),
          estado: this.estadoPara(c, yo),
        },
      ];
    });
    return {
      mensajes: resumenes.filter((r) => r.estado !== 'recibida'),
      solicitudes: resumenes.filter((r) => r.estado === 'recibida'),
      recibirSolicitudes: await this.recibeSolicitudes(yo),
      bloqueados: [...bloqueados].flatMap((id) => personas.get(id) ?? []),
    };
  }

  /** Solo cuentas activas: una suspendida deja de verse. */
  private async activos(
    ids: string[],
  ): Promise<Map<string, CreadorEncontrado>> {
    const activas = await this.directorio.nombres(ids);
    return this.perfiles.deUsuarios([...activas.keys()]);
  }

  /** "eliminada" y "solicitud" se ven igual para quien la envió. */
  private estadoPara(c: Fila, yo: string): ResumenConversacion['estado'] {
    if (c.estado === 'aceptada') return 'abierta';
    return c.iniciadorId === yo ? 'enviada' : 'recibida';
  }

  async sinLeer(yo: string): Promise<{ sinLeer: number }> {
    const { mensajes: m, solicitudes } = await this.bandeja(yo);
    return {
      sinLeer: [...m, ...solicitudes].filter((r) => r.sinLeer).length,
    };
  }

  async leer(yo: string, id: string, antes?: string): Promise<Conversacion> {
    const c = await this.mia(yo, id);
    const con = (await this.activos([this.otro(c, yo)])).get(this.otro(c, yo));
    if (!con) throw noExiste();
    const { filas, siguiente } = cortar(
      await this.db
        .select()
        .from(mensajes)
        .where(
          and(
            eq(mensajes.conversacionId, id),
            antesDe(antes, mensajes.fecha, mensajes.id),
          ),
        )
        .orderBy(desc(mensajes.fecha), desc(mensajes.id))
        .limit(POR_PAGINA + 1),
      POR_PAGINA,
    );
    const ultimo = filas[0];
    if (!antes && ultimo) {
      // Hasta el último que se mostró: uno que llegue en este instante sigue sin leer.
      const campo = c.iniciadorId === yo ? 'leyoIniciador' : 'leyoReceptor';
      await this.db
        .update(conversaciones)
        .set({ [campo]: ultimo.fecha })
        .where(
          and(
            eq(conversaciones.id, id),
            or(
              isNull(conversaciones[campo]),
              lt(conversaciones[campo], ultimo.fecha),
            ),
          ),
        );
    }
    return {
      id: c.id,
      con,
      estado: this.estadoPara(c, yo),
      mensajes: filas.reverse().map((m) => ({
        id: m.id,
        texto: m.texto,
        fecha: m.fecha.toISOString(),
        mio: m.autorId === yo,
      })),
      antes: siguiente,
    };
  }

  /** Antes de escribir desde un perfil: ¿ya hay conversación? ¿llega directo? */
  async con(yo: string, artistaId: string): Promise<ConversacionCon> {
    const otro = await this.destino(yo, artistaId);
    const c = await this.entre(yo, otro.usuarioId);
    const con = (await this.activos([otro.usuarioId])).get(otro.usuarioId);
    if (!con)
      throw new NotFoundException('No puedes escribirle a este perfil.');
    const oculta = c?.estado === 'eliminada' && c.receptorId === yo;
    return {
      id: c && !oculta ? c.id : null,
      directo: await this.seSiguen(yo, otro),
      con,
    };
  }

  // --- Escribir ---

  async empezar(
    yo: string,
    { artistaId, texto }: NuevaConversacion,
  ): Promise<{ id: string }> {
    const otro = await this.destino(yo, artistaId);
    if (await this.bloqueo(yo, otro.usuarioId))
      throw new ForbiddenException('Desbloquéalo para escribirle.');
    const existente = await this.entre(yo, otro.usuarioId);
    if (existente) {
      await this.agregar(yo, existente, texto);
      return { id: existente.id };
    }
    const directo = await this.seSiguen(yo, otro);
    if (!directo) {
      if (!(await this.recibeSolicitudes(otro.usuarioId)))
        throw new ForbiddenException(
          'Este creador solo recibe mensajes de quienes sigue.',
        );
      await this.exigirCupo(yo);
    }
    await this.limites.exigir('escribir', yo, ESCRIBIR);
    // Si lo bloqueó, se guarda como eliminada: para quien escribe, todo se ve igual.
    const bloqueado = await this.bloqueo(otro.usuarioId, yo);
    try {
      const id = await this.db.transaction(async (tx) => {
        const ahora = new Date();
        const [c] = await tx
          .insert(conversaciones)
          .values({
            iniciadorId: yo,
            receptorId: otro.usuarioId,
            estado: bloqueado
              ? 'eliminada'
              : directo
                ? 'aceptada'
                : 'solicitud',
            ultimoEn: ahora,
            leyoIniciador: ahora,
          })
          .returning({ id: conversaciones.id });
        await tx.insert(mensajes).values({
          conversacionId: c!.id,
          autorId: yo,
          texto,
          fecha: ahora,
        });
        return c!.id;
      });
      return { id };
    } catch (e) {
      // Los dos se escribieron al mismo tiempo.
      if (!esValorRepetido(e, 'conversaciones_pareja')) throw e;
      const c = (await this.entre(yo, otro.usuarioId))!;
      await this.agregar(yo, c, texto);
      return { id: c.id };
    }
  }

  private async exigirCupo(yo: string): Promise<void> {
    const perfil = await this.perfiles.propio(yo);
    const creada = await this.directorio.creadaEn(yo);
    const nueva =
      !creada ||
      Date.now() - creada.getTime() < DIAS_CUENTA_NUEVA * UN_DIA * 60_000;
    const maximo =
      nueva || perfil.verificacion !== 'verificado'
        ? SOLICITUDES_AL_DIA_NUEVAS
        : SOLICITUDES_AL_DIA;
    if (
      !(await this.limites.consumir('solicitud-mensaje', yo, {
        maximo,
        minutos: UN_DIA,
      }))
    )
      throw new ForbiddenException(
        `Puedes enviar ${maximo} solicitudes nuevas al día. Vuelve mañana.`,
      );
  }

  async escribir(yo: string, id: string, texto: string): Promise<void> {
    await this.agregar(yo, await this.mia(yo, id), texto);
  }

  private async agregar(yo: string, c: Fila, texto: string): Promise<void> {
    const otro = this.otro(c, yo);
    if (await this.bloqueo(yo, otro))
      throw new ForbiddenException('Desbloquéalo para escribirle.');
    const soyIniciador = c.iniciadorId === yo;
    if (soyIniciador && c.estado !== 'aceptada') {
      const mio = await this.perfiles.propio(yo);
      const suyo = (await this.perfiles.deUsuarios([otro])).get(otro);
      const ahoraSeSiguen =
        suyo &&
        !(await this.bloqueo(otro, yo)) &&
        (await this.seguidos.sigue(yo, suyo.id)) &&
        (await this.seguidos.sigue(otro, mio.id));
      if (!ahoraSeSiguen)
        throw new ForbiddenException(
          'Tu solicitud ya está enviada. Podrás escribir más cuando la acepte.',
        );
    }
    if (c.estado === 'aceptada' && (await this.bloqueo(otro, yo)))
      throw new ForbiddenException(
        'Ya no puedes escribir en esta conversación.',
      );
    await this.limites.exigir('escribir', yo, ESCRIBIR);
    const ahora = new Date();
    await this.db.transaction(async (tx) => {
      await tx.insert(mensajes).values({
        conversacionId: c.id,
        autorId: yo,
        texto,
        fecha: ahora,
      });
      // Responder una solicitud es aceptarla.
      await tx
        .update(conversaciones)
        .set({
          ultimoEn: ahora,
          estado: 'aceptada',
          [soyIniciador ? 'leyoIniciador' : 'leyoReceptor']: ahora,
        })
        .where(eq(conversaciones.id, c.id));
    });
  }

  // --- Decidir ---

  /** Solo quien la recibió. */
  async decidir(yo: string, id: string, acepta: boolean): Promise<void> {
    const c = await this.mia(yo, id);
    if (c.receptorId !== yo || c.estado !== 'solicitud')
      throw new BadRequestException('Esta solicitud ya no está pendiente.');
    await this.db
      .update(conversaciones)
      .set({ estado: acepta ? 'aceptada' : 'eliminada' })
      .where(eq(conversaciones.id, id));
  }

  /** Por el perfil, porque también se puede bloquear a quien nunca escribió. */
  async bloquear(yo: string, artistaId: string): Promise<void> {
    const a = await this.perfiles.porId(artistaId);
    if (!a?.usuarioId || a.usuarioId === yo)
      throw new NotFoundException('No encontramos este perfil.');
    await this.db
      .insert(bloqueos)
      .values({ usuarioId: yo, bloqueadoId: a.usuarioId })
      .onConflictDoNothing();
    // Una solicitud pendiente se elimina; quien la envió la sigue viendo igual.
    await this.db
      .update(conversaciones)
      .set({ estado: 'eliminada' })
      .where(
        and(
          eq(conversaciones.iniciadorId, a.usuarioId),
          eq(conversaciones.receptorId, yo),
          eq(conversaciones.estado, 'solicitud'),
        ),
      );
  }

  async desbloquear(yo: string, artistaId: string): Promise<void> {
    const a = await this.perfiles.porId(artistaId);
    if (!a?.usuarioId) return;
    await this.db
      .delete(bloqueos)
      .where(
        and(eq(bloqueos.usuarioId, yo), eq(bloqueos.bloqueadoId, a.usuarioId)),
      );
  }

  async ajustar(yo: string, recibirSolicitudes: boolean): Promise<void> {
    await this.db
      .insert(ajustesMensajes)
      .values({ usuarioId: yo, recibirSolicitudes })
      .onConflictDoUpdate({
        target: ajustesMensajes.usuarioId,
        set: { recibirSolicitudes },
      });
  }

  async solicitudesPendientes(yo: string): Promise<number> {
    const [fila] = await this.db
      .select({ n: count() })
      .from(conversaciones)
      .where(
        and(
          eq(conversaciones.receptorId, yo),
          eq(conversaciones.estado, 'solicitud'),
        ),
      );
    return fila?.n ?? 0;
  }

  // --- Reportes y datos ---

  /**
   * Lo que ve moderación cuando alguien reporta una conversación en la que participa:
   * una copia de los últimos mensajes. null si no es suya.
   */
  async copiaParaReporte(id: string, yo: string) {
    const c = await this.mia(yo, id).catch(() => null);
    if (!c) return null;
    const filas = await this.db
      .select({
        autorId: mensajes.autorId,
        texto: mensajes.texto,
        fecha: mensajes.fecha,
      })
      .from(mensajes)
      .where(eq(mensajes.conversacionId, id))
      .orderBy(desc(mensajes.fecha))
      .limit(50);
    const nombres = await this.directorio.nombres(filas.map((f) => f.autorId));
    return {
      /** A quién se reporta: la otra persona. */
      de: this.otro(c, yo),
      copia: filas.reverse().map((f) => ({
        de: nombres.get(f.autorId) ?? 'cuenta sin acceso',
        texto: f.texto,
        fecha: f.fecha.toISOString(),
      })),
    };
  }

  /** Sus mensajes completos; de los que recibió, también: son su correspondencia. */
  private async misDatos(yo: string) {
    const suyas = await this.db
      .select()
      .from(conversaciones)
      .where(
        or(
          eq(conversaciones.iniciadorId, yo),
          and(
            eq(conversaciones.receptorId, yo),
            ne(conversaciones.estado, 'eliminada'),
          ),
        ),
      );
    const nombres = await this.directorio.nombres(
      suyas.map((c) => this.otro(c, yo)),
    );
    const textos = suyas.length
      ? await this.db
          .select()
          .from(mensajes)
          .where(
            inArray(
              mensajes.conversacionId,
              suyas.map((c) => c.id),
            ),
          )
          .orderBy(mensajes.fecha)
      : [];
    const bloqueados = await this.db
      .select({ id: bloqueos.bloqueadoId, desde: bloqueos.desde })
      .from(bloqueos)
      .where(eq(bloqueos.usuarioId, yo));
    const quienes = await this.directorio.nombres(bloqueados.map((b) => b.id));
    return {
      mensajes: suyas.map((c) => ({
        con: nombres.get(this.otro(c, yo)) ?? 'cuenta sin acceso',
        mensajes: textos
          .filter((m) => m.conversacionId === c.id)
          .map((m) => ({
            de: m.autorId === yo ? 'tú' : 'la otra persona',
            texto: m.texto,
            fecha: m.fecha,
          })),
      })),
      cuentasQueBloqueaste: bloqueados.map((b) => ({
        cuenta: quienes.get(b.id),
        desde: b.desde,
      })),
    };
  }
}
