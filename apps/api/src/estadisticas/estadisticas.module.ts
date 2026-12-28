import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  clicPlataformaSchema,
  idSchema,
  NOMBRES_CREDITO,
  periodoSchema,
  PLATAFORMAS,
  type CancionConContexto,
  type Cifra,
  type ClicPlataforma,
  type ConId,
  type ConPeriodo,
  type Estadisticas,
  type InicioEstudio,
  type Pendiente,
  type Periodo,
  type ResumenEstadisticas,
} from '@escena/tipos';
import { AgendaModule } from '../agenda/agenda.module.js';
import { AgendaService } from '../agenda/agenda.service.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { MusicaService } from '../catalogo/musica.service.js';
import { PerfilService, type FilaArtista } from '../catalogo/perfil.service.js';
import { SIN_FOTO } from '../catalogo/tablas.js';
import type { Lector } from '../comun/acceso/lector.js';
import {
  LectorActual,
  Roles,
  SesionActual,
  type Sesion,
} from '../comun/acceso/sesion.js';
import { Limites } from '../comun/limites/limites.js';
import { PublicaConLector } from '../comun/publica.decorator.js';
import { MensajesModule } from '../mensajes/mensajes.module.js';
import { MensajesService } from '../mensajes/mensajes.service.js';
import { SeguidosService } from '../social/seguidos.service.js';
import { SocialModule } from '../social/social.module.js';
import {
  diaHace,
  MetricasService,
  type TipoMetrica,
} from './metricas.service.js';

const UN_DIA = 24 * 60;
const MAS_ESCUCHADAS = 10;

@Injectable()
export class EstadisticasService {
  constructor(
    private readonly metricas: MetricasService,
    private readonly catalogo: CatalogoService,
    private readonly musica: MusicaService,
    private readonly perfiles: PerfilService,
    private readonly seguidos: SeguidosService,
    private readonly agenda: AgendaService,
    private readonly mensajes: MensajesService,
    private readonly limites: Limites,
  ) {}

  // --- Contar. Se cuenta sin guardar quién fue. ---

  /**
   * La web avisa cuando alguien oyó al menos 30 segundos (o la mitad). Cada persona suma
   * como máximo una por duración de la canción y 20 al día, para que nadie infle cifras.
   */
  async escucho(id: string, lector: Lector, ip: string): Promise<void> {
    const c = await this.catalogo.duenoDeCancion(id, lector);
    if (!c) throw new NotFoundException('No encontramos esta canción.');
    const quien = `${lector.usuarioId ?? ip}|${id}`;
    if (await this.esPropio(c.artistaId, lector)) return;
    const seguida = await this.limites.consumir('escucha', quien, {
      maximo: 1,
      minutos: Math.max(0.5, c.duracionSegundos / 60 / 2),
    });
    if (
      seguida &&
      (await this.limites.consumir('escucha-dia', quien, {
        maximo: 20,
        minutos: UN_DIA,
      }))
    )
      await this.metricas.sumar(c.artistaId, 'escucha', id);
  }

  async visito(artistaId: string, lector: Lector, ip: string): Promise<void> {
    await this.unaAlDia(artistaId, 'visita', 'perfil', lector, ip);
  }
  async clic(
    artistaId: string,
    plataforma: string,
    lector: Lector,
    ip: string,
  ): Promise<void> {
    await this.unaAlDia(artistaId, 'clic', plataforma, lector, ip);
  }

  private async unaAlDia(
    artistaId: string,
    tipo: TipoMetrica,
    objeto: string,
    lector: Lector,
    ip: string,
  ): Promise<void> {
    if (!(await this.catalogo.resumenes([artistaId])).has(artistaId))
      throw new NotFoundException('No encontramos este artista.');
    if (await this.esPropio(artistaId, lector)) return;
    const quien = `${lector.usuarioId ?? ip}|${artistaId}|${objeto}`;
    if (
      await this.limites.consumir(tipo, quien, { maximo: 1, minutos: UN_DIA })
    )
      await this.metricas.sumar(artistaId, tipo, objeto);
  }

  private async esPropio(artistaId: string, lector: Lector): Promise<boolean> {
    return (
      lector.usuarioId !== null &&
      (await this.catalogo.usuarioDeArtista(artistaId)) === lector.usuarioId
    );
  }

  async masEscuchadas(lector: Lector): Promise<CancionConContexto[]> {
    // De más, por si alguna ya no es pública o quien mira no la puede ver.
    const ids = await this.metricas.masEscuchadas(
      diaHace(7),
      MAS_ESCUCHADAS * 3,
    );
    return (await this.catalogo.cancionesConContexto(ids, lector)).slice(
      0,
      MAS_ESCUCHADAS,
    );
  }

  // --- Leer lo propio ---

  private async resumen(
    a: FilaArtista,
    periodo: Periodo,
  ): Promise<ResumenEstadisticas> {
    const dias = periodo === 'todo' ? null : Number(periodo);
    // Los últimos N días contando hoy, contra los N anteriores.
    const desde = dias ? diaHace(dias - 1) : null;
    const antes = dias ? diaHace(dias * 2 - 1) : null;
    const cifra = async (tipo: TipoMetrica): Promise<Cifra> => ({
      valor: await this.metricas.total(a.id, tipo, desde),
      anterior:
        desde && antes
          ? await this.metricas.total(a.id, tipo, antes, desde)
          : null,
    });
    return {
      escuchas: await cifra('escucha'),
      visitas: await cifra('visita'),
      clics: await cifra('clic'),
      seguidores: await this.seguidos.seguidores(a.id),
      seguidoresNuevos: {
        valor: await this.seguidos.nuevos(a.id, desde),
        anterior:
          desde && antes
            ? await this.seguidos.nuevos(a.id, antes, desde)
            : null,
      },
    };
  }

  async ver(usuarioId: string, periodo: Periodo): Promise<Estadisticas> {
    const a = await this.perfiles.propio(usuarioId);
    const desde = periodo === 'todo' ? null : diaHace(Number(periodo) - 1);
    const porMes = periodo === 'todo';
    const contados = await this.metricas.porFecha(a.id, desde, porMes);
    // Los días sin escuchas también salen, en cero.
    const porDia = new Map(contados.map((s) => [s.desde, s.escuchas]));
    const serie = porMes
      ? contados
      : Array.from({ length: Number(periodo) }, (_, i) => {
          const dia = diaHace(Number(periodo) - 1 - i);
          return { desde: dia, escuchas: porDia.get(dia) ?? 0 };
        });
    const top = await this.metricas.porObjeto(a.id, 'escucha', desde, 30);
    const datos = await this.musica.datosDeCanciones(
      a.id,
      top.map((t) => t.objeto),
    );
    const clics = await this.metricas.porObjeto(a.id, 'clic', desde, 20);
    return {
      ...(await this.resumen(a, periodo)),
      serie,
      porMes,
      canciones: top
        .flatMap((t) => {
          const d = datos.get(t.objeto);
          return d ? [{ id: t.objeto, ...d, escuchas: t.n }] : [];
        })
        .slice(0, 10),
      plataformas: PLATAFORMAS.map((plataforma) => ({
        plataforma,
        clics: clics.find((c) => c.objeto === plataforma)?.n ?? 0,
      })).sort((x, y) => y.clics - x.clics),
    };
  }

  /** Inicio del estudio: la semana y lo que está esperando una respuesta. */
  async inicio(usuarioId: string): Promise<InicioEstudio> {
    const a = await this.perfiles.propio(usuarioId);
    const pendientes: Pendiente[] = [];
    for (const c of await this.musica.creditosRecibidos(usuarioId))
      if (c.estado === 'pendiente')
        pendientes.push({
          tipo: 'credito',
          titulo: `${c.de.nombre} te dio crédito en «${c.cancion}»`,
          detalle: NOMBRES_CREDITO[c.tipo],
          ruta: '/estudio/musica/creditos',
          accion: 'Revisar',
        });
    const fechas = await this.agenda.pendientes(a.id);
    if (fechas)
      pendientes.push({
        tipo: 'fecha',
        titulo:
          fechas === 1
            ? 'Tienes una solicitud de fecha'
            : `Tienes ${fechas} solicitudes de fecha`,
        detalle: 'Alguien quiere que toques',
        ruta: '/estudio/agenda',
        accion: 'Ver agenda',
      });
    const solicitudes = await this.mensajes.solicitudesPendientes(usuarioId);
    if (solicitudes)
      pendientes.push({
        tipo: 'mensajes',
        titulo:
          solicitudes === 1
            ? 'Un creador quiere escribirte'
            : `${solicitudes} creadores quieren escribirte`,
        detalle: 'Solicitudes de mensaje',
        ruta: '/estudio/mensajes/solicitudes',
        accion: 'Ver',
      });
    for (const l of await this.musica.listar(usuarioId))
      if (l.estado === 'borrador')
        pendientes.push({
          tipo: 'borrador',
          titulo: `«${l.titulo}» está en borrador`,
          detalle:
            l.listas === l.canciones
              ? 'Listo para publicar'
              : 'Preparando el audio',
          ruta: `/estudio/musica/${l.id}`,
          accion: 'Continuar',
        });
    if (a.fotoUrl === SIN_FOTO || !a.biografiaCorta)
      pendientes.push({
        tipo: 'perfil',
        titulo: 'Completa tu perfil',
        detalle: 'Agrega tu foto y una frase que te presente',
        ruta: '/estudio/perfil',
        accion: 'Editar',
      });
    return {
      semana: await this.resumen(a, '7'),
      pendientes: pendientes.slice(0, 20),
    };
  }
}

@Controller()
export class EstadisticasController {
  constructor(private readonly estadisticas: EstadisticasService) {}

  // --- Públicas: cuentan, no muestran nada privado ---

  @PublicaConLector()
  @Get('mas-escuchadas')
  masEscuchadas(@LectorActual() lector: Lector): Promise<CancionConContexto[]> {
    return this.estadisticas.masEscuchadas(lector);
  }

  @PublicaConLector()
  @Post('canciones/:id/escucha')
  @HttpCode(HttpStatus.NO_CONTENT)
  escucho(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.estadisticas.escucho(id, lector, peticion.ip ?? '');
  }

  @PublicaConLector()
  @Post('comunidad/:id/visita')
  @HttpCode(HttpStatus.NO_CONTENT)
  visito(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.estadisticas.visito(id, lector, peticion.ip ?? '');
  }

  @PublicaConLector()
  @Post('comunidad/:id/clic')
  @HttpCode(HttpStatus.NO_CONTENT)
  clic(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: clicPlataformaSchema }) { plataforma }: ClicPlataforma,
    @LectorActual() lector: Lector,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.estadisticas.clic(id, plataforma, lector, peticion.ip ?? '');
  }

  // --- Solo lo propio ---

  @Roles('artista')
  @Get('estudio/estadisticas')
  ver(
    @Query({ schema: periodoSchema }) { periodo }: ConPeriodo,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<Estadisticas> {
    return this.estadisticas.ver(usuarioId, periodo);
  }

  @Roles('artista')
  @Get('estudio/inicio')
  inicio(@SesionActual() { usuarioId }: Sesion): Promise<InicioEstudio> {
    return this.estadisticas.inicio(usuarioId);
  }
}

@Module({
  imports: [CatalogoModule, SocialModule, AgendaModule, MensajesModule],
  controllers: [EstadisticasController],
  providers: [EstadisticasService],
})
export class EstadisticasModule {}
