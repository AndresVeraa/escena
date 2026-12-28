import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { and, count, desc, eq } from 'drizzle-orm';
import {
  calcularEdad,
  MAYORIA_DE_EDAD,
  NOMBRES_EVENTO,
  type Agenda,
  type NuevaSolicitudFecha,
  type SolicitudFecha,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { FechasService } from '../catalogo/fechas.service.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { Eventos } from '../comun/eventos.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { TEXTOS_CORREOS } from '../cuentas/textos-correos.js';
import { solicitudesFecha } from './tablas.js';

const AL_DIA: Regla = { maximo: 5, minutos: 24 * 60 };
const enPalabras = (fecha: string) =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date(fecha));

@Injectable()
export class AgendaService implements OnModuleInit {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly perfiles: PerfilService,
    private readonly fechas: FechasService,
    private readonly directorio: DirectorioService,
    private readonly limites: Limites,
    private readonly eventos: Eventos,
    private readonly datos: DatosPersonales,
  ) {}

  onModuleInit(): void {
    this.datos.agregar(async (usuarioId) => ({
      solicitudesDeFechaQueEnviaste: await this.db
        .select({
          tipo: solicitudesFecha.tipo,
          fecha: solicitudesFecha.fecha,
          lugar: solicitudesFecha.lugar,
          ciudad: solicitudesFecha.ciudad,
          mensaje: solicitudesFecha.mensaje,
          estado: solicitudesFecha.estado,
          creada: solicitudesFecha.creada,
        })
        .from(solicitudesFecha)
        .where(eq(solicitudesFecha.usuarioId, usuarioId)),
    }));
  }

  /** La envía cualquier adulto con sesión: un bar, un organizador, un fan. */
  async pedir(sesion: Sesion, s: NuevaSolicitudFecha): Promise<void> {
    if (calcularEdad(sesion.fechaNacimiento) < MAYORIA_DE_EDAD)
      throw new ForbiddenException(
        'Para pedir una fecha necesitas ser mayor de 18 años.',
      );
    const a = await this.perfiles.porId(s.artistaId);
    if (!a || !a.publico || !a.recibeFechas || !a.usuarioId)
      throw new NotFoundException(
        'Este perfil no recibe solicitudes de fecha.',
      );
    if (a.usuarioId === sesion.usuarioId)
      throw new BadRequestException('Este perfil es tuyo.');
    if (!(Date.parse(s.fecha) > Date.now()))
      throw new BadRequestException('Elige una fecha futura.');
    await this.limites.exigir('pedir-fecha', sesion.usuarioId, AL_DIA);
    const { acepta: _acepta, ...datos } = s;
    await this.db
      .insert(solicitudesFecha)
      .values({ ...datos, usuarioId: sesion.usuarioId });
    const para =
      a.correoContacto ?? (await this.directorio.correo(a.usuarioId));
    if (para)
      await this.correos.enviar(
        this.textos.solicitudFecha(para, {
          de: sesion.nombreUsuario,
          correo: sesion.correo,
          evento: NOMBRES_EVENTO[s.tipo],
          cuando: enPalabras(s.fecha),
          lugar: `${s.lugar}, ${s.ciudad}`,
          mensaje: s.mensaje,
        }),
      );
    await this.eventos.emitir('fecha.pedida', {
      usuarioId: a.usuarioId,
      autorId: sesion.usuarioId,
      detalle: `${s.lugar}, ${s.ciudad}`,
    });
  }

  async agenda(usuarioId: string): Promise<Agenda> {
    const a = await this.perfiles.propio(usuarioId);
    const filas = await this.db
      .select()
      .from(solicitudesFecha)
      .where(eq(solicitudesFecha.artistaId, a.id))
      .orderBy(desc(solicitudesFecha.creada))
      .limit(100);
    const nombres = await this.directorio.nombres(
      filas.map((f) => f.usuarioId),
    );
    const solicitudes = await Promise.all(
      filas.map(async (f): Promise<SolicitudFecha | null> => {
        const de = nombres.get(f.usuarioId);
        const correo = de && (await this.directorio.correo(f.usuarioId));
        if (!de || !correo) return null;
        return {
          id: f.id,
          tipo: f.tipo,
          fecha: f.fecha,
          lugar: f.lugar,
          ciudad: f.ciudad,
          mensaje: f.mensaje,
          de,
          correo,
          estado: f.estado,
          creada: f.creada.toISOString(),
        };
      }),
    );
    return {
      fechas: await this.fechas.listar(a.id),
      solicitudes: solicitudes.filter((s) => s !== null),
      recibeFechas: a.recibeFechas,
    };
  }

  /** Aceptar no es un contrato: crea la fecha "por confirmar" y le avisa al organizador. */
  async responder(
    usuarioId: string,
    id: string,
    acepta: boolean,
  ): Promise<Agenda> {
    const a = await this.perfiles.propio(usuarioId);
    const [s] = await this.db
      .update(solicitudesFecha)
      .set({ estado: acepta ? 'aceptada' : 'rechazada' })
      .where(
        and(
          eq(solicitudesFecha.id, id),
          eq(solicitudesFecha.artistaId, a.id),
          eq(solicitudesFecha.estado, 'pendiente'),
        ),
      )
      .returning();
    if (!s) throw new ConflictException('Esa solicitud ya no está pendiente.');
    if (acepta)
      await this.fechas.crear(usuarioId, {
        fecha: s.fecha,
        lugar: s.lugar,
        ciudad: s.ciudad,
        boletasUrl: null,
        nota: `Solicitud de ${(await this.directorio.nombres([s.usuarioId])).get(s.usuarioId) ?? 'una cuenta de Escena'}`,
        confirmada: false,
      });
    const correo = await this.directorio.correo(s.usuarioId);
    if (correo)
      await this.correos.enviar(
        this.textos.respuestaFecha(correo, {
          artista: a.nombre,
          cuando: enPalabras(s.fecha),
          lugar: s.lugar,
          acepta,
        }),
      );
    return this.agenda(usuarioId);
  }

  async pendientes(artistaId: string): Promise<number> {
    const [fila] = await this.db
      .select({ n: count() })
      .from(solicitudesFecha)
      .where(
        and(
          eq(solicitudesFecha.artistaId, artistaId),
          eq(solicitudesFecha.estado, 'pendiente'),
        ),
      );
    return fila?.n ?? 0;
  }

  /** Para reportarla hay que haberla recibido. */
  async recibio(
    id: string,
    usuarioId: string,
  ): Promise<{ texto: string; de: string } | null> {
    const [s] = await this.db
      .select()
      .from(solicitudesFecha)
      .where(eq(solicitudesFecha.id, id));
    if (!s) return null;
    const a = await this.perfiles.porId(s.artistaId);
    return a?.usuarioId === usuarioId
      ? { texto: s.mensaje, de: s.usuarioId }
      : null;
  }
}
