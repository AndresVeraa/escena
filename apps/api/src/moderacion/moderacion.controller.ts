import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  antesDeAccionSchema,
  apelarSchema,
  idSchema,
  nombrarSchema,
  nuevoCodigoSchema,
  nuevoReporteSchema,
  resolverApelacionSchema,
  resolverCasoSchema,
  resolverVerificacionSchema,
  soloContrasenaSchema,
  soloTokenSchema,
  type AntesDeAccion,
  type Apelacion,
  type Apelar,
  type CodigoFundador,
  type ConId,
  type DetalleCaso,
  type MedidaApelable,
  type MedidaTomada,
  type Miembro,
  type Nombrar,
  type NuevoCodigo,
  type NuevoReporte,
  type PaginaRegistro,
  type PanelModeracion,
  type PorVerificar,
  type ResolverApelacion,
  type ResolverCaso,
  type ResolverVerificacion,
  type ResumenCaso,
  type SolicitudMenor,
  type SoloContrasena,
  type SoloToken,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import {
  Equipo,
  LectorActual,
  PermiteCuentaInactiva,
  SesionActual,
  SoloAdministracion,
  type Sesion,
} from '../comun/acceso/sesion.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { Publica } from '../comun/publica.decorator.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { ipDe } from '../cuentas/autenticacion.js';
import { CuentasService } from '../cuentas/cuentas.service.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { EquipoService } from '../cuentas/equipo.service.js';
import { TEXTOS_CORREOS } from '../cuentas/textos-correos.js';
import { FallasService } from '../fallas/fallas.module.js';
import { ApelacionesService } from './apelaciones.service.js';
import { CasosService, esAdministracion } from './casos.service.js';
import { RegistroService } from './registro.service.js';
import { VerificacionesService } from './verificaciones.service.js';
import { Visor } from './visor.js';

const LIMITE_REPORTES: Regla = { maximo: 20, minutos: 60 };
const LIMITE_APELAR: Regla = { maximo: 20, minutos: 15 };
const LIMITE_REENVIAR: Regla = { maximo: 3, minutos: 24 * 60 };
/** Escuchar una canción son muchas peticiones: se anota una vez cada diez minutos. */
const UNA_VEZ: Regla = { maximo: 1, minutos: 10 };

const estadoSchema = z.object({
  estado: z.enum(['abierto', 'cerrado']).default('abierto'),
});
const archivoSchema = z.object({
  id: z.uuid(),
  n: z.coerce.number().int().min(0).max(50),
});
const cancionSchema = z.object({ id: z.uuid(), cancionId: z.uuid() });

/** Lo que puede hacer cualquier persona: reportar, y responder a una medida sobre su cuenta. */
@Controller()
export class ReportesController {
  constructor(
    private readonly casos: CasosService,
    private readonly apelaciones: ApelacionesService,
    private readonly limites: Limites,
  ) {}

  @Post('reportes')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reportar(
    @Body({ schema: nuevoReporteSchema }) datos: NuevoReporte,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    await this.limites.exigir('reportar', lector.usuarioId!, LIMITE_REPORTES);
    await this.casos.reportar(datos, lector);
  }

  /** Con la cuenta suspendida hay que poder leer por qué. */
  @Get('medidas')
  @PermiteCuentaInactiva()
  mias(
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<(MedidaTomada & { sobre: string })[]> {
    return this.apelaciones.mias(usuarioId);
  }

  // El permiso es el enlace del correo: funciona aunque la cuenta esté suspendida.
  @Publica()
  @Post('apelaciones/ver')
  @HttpCode(HttpStatus.OK)
  async verMedida(
    @Body({ schema: soloTokenSchema }) { token }: SoloToken,
    @Req() peticion: Request,
  ): Promise<MedidaApelable> {
    await this.limites.exigir('apelar', ipDe(peticion), LIMITE_APELAR);
    return this.apelaciones.ver(token);
  }

  @Publica()
  @Post('apelaciones')
  @HttpCode(HttpStatus.NO_CONTENT)
  async apelar(
    @Body({ schema: apelarSchema }) { token, texto }: Apelar,
    @Req() peticion: Request,
  ): Promise<void> {
    await this.limites.exigir('apelar', ipDe(peticion), LIMITE_APELAR);
    await this.apelaciones.apelar(token, texto);
  }
}

/** El panel. Todo exige rol, dos pasos y haber entrado hace poco (ver GuardiaAcceso). */
@Controller('moderacion')
@Equipo()
export class ModeracionController {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly casos: CasosService,
    private readonly apelaciones: ApelacionesService,
    private readonly verificaciones: VerificacionesService,
    private readonly registro: RegistroService,
    private readonly equipo: EquipoService,
    private readonly cuentas: CuentasService,
    private readonly directorio: DirectorioService,
    private readonly perfiles: PerfilService,
    private readonly limites: Limites,
    private readonly visor: Visor,
    private readonly fallas: FallasService,
  ) {}

  @Get('panel')
  async panel(@SesionActual() yo: Sesion): Promise<PanelModeracion> {
    const admin = esAdministracion(yo);
    const [cuentas, perfiles, casos, apelaciones, menores, actividad, fallas] =
      await Promise.all([
        this.equipo.conteos(),
        this.perfiles.conteos(),
        this.casos.conteos(),
        this.apelaciones.cuantas(),
        admin ? this.equipo.cuantosMenores() : null,
        this.registro.pagina(admin ? null : yo.usuarioId, undefined, 6),
        this.fallas.cuantasFaltan(),
      ]);
    return {
      rol: yo.rol as PanelModeracion['rol'],
      ...cuentas,
      verificados: perfiles.verificados,
      porVerificar: perfiles.pendientes,
      ...casos,
      apelaciones,
      menores,
      fallas,
      actividad: actividad.elementos,
    };
  }

  /** Administración ve todo; quien modera, lo que hizo. */
  @Get('registro')
  verRegistro(
    @Query({ schema: antesDeAccionSchema }) { antes }: AntesDeAccion,
    @SesionActual() yo: Sesion,
  ): Promise<PaginaRegistro> {
    return this.registro.pagina(
      esAdministracion(yo) ? null : yo.usuarioId,
      antes,
    );
  }

  // --- Casos ---

  @Get('casos')
  cola(
    @Query({ schema: estadoSchema }) { estado }: z.infer<typeof estadoSchema>,
    @SesionActual() yo: Sesion,
  ): Promise<ResumenCaso[]> {
    return this.casos.cola(yo, estado);
  }

  @Get('casos/:id')
  caso(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() yo: Sesion,
  ): Promise<DetalleCaso> {
    return this.casos.detalle(id, yo);
  }

  @Post('casos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  resolver(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: resolverCasoSchema }) decision: ResolverCaso,
    @SesionActual() yo: Sesion,
  ): Promise<void> {
    return this.casos.resolver(id, decision, yo);
  }

  @Get('casos/:id/archivos/:n')
  async archivo(
    @Param({ schema: archivoSchema })
    { id, n }: z.infer<typeof archivoSchema>,
    @SesionActual() yo: Sesion,
    @Req() peticion: Request,
    @Res() respuesta: Response,
  ): Promise<void> {
    const { clase, clave, caso } = await this.casos.archivo(id, n, yo);
    this.visor.exigirDesdeElPanel(peticion, clase);
    if (
      await this.limites.consumir(
        'ver-archivo',
        `${yo.usuarioId}|${id}|${n}`,
        UNA_VEZ,
      )
    )
      await this.registro.anotar(this.db, yo, {
        accion: clase === 'imagen' ? 'Vio una imagen' : 'Escuchó un audio',
        caso,
      });
    await this.visor.mostrar(clave, peticion, respuesta);
  }

  // --- Apelaciones ---

  @Get('apelaciones')
  pendientes(@SesionActual() yo: Sesion): Promise<Apelacion[]> {
    return this.apelaciones.pendientes(yo);
  }

  @Post('apelaciones/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  responder(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: resolverApelacionSchema }) datos: ResolverApelacion,
    @SesionActual() yo: Sesion,
  ): Promise<void> {
    return this.apelaciones.resolver(id, datos, yo);
  }

  // --- Creadores ---

  @Get('creadores')
  porVerificar(): Promise<PorVerificar[]> {
    return this.verificaciones.pendientes();
  }

  @Post('creadores/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  verificar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: resolverVerificacionSchema }) datos: ResolverVerificacion,
    @SesionActual() yo: Sesion,
  ): Promise<void> {
    return this.verificaciones.resolver(id, datos, yo);
  }

  @Get('creadores/:id/canciones/:cancionId')
  async cancion(
    @Param({ schema: cancionSchema })
    { id, cancionId }: z.infer<typeof cancionSchema>,
    @Req() peticion: Request,
    @Res() respuesta: Response,
  ): Promise<void> {
    this.visor.exigirDesdeElPanel(peticion, 'audio');
    await this.visor.mostrar(
      await this.verificaciones.audio(id, cancionId),
      peticion,
      respuesta,
    );
  }

  @Get('codigos')
  codigos(): Promise<CodigoFundador[]> {
    return this.verificaciones.codigos();
  }

  /** El código se ve una sola vez: en la base queda su huella. */
  @Post('codigos')
  crearCodigo(
    @Body({ schema: nuevoCodigoSchema }) { nota }: NuevoCodigo,
    @SesionActual() yo: Sesion,
  ): Promise<{ codigo: string }> {
    return this.verificaciones.crearCodigo(nota, yo);
  }

  // --- Menores: solo consultar y reenviar ---

  @Get('menores')
  @SoloAdministracion()
  async menores(@SesionActual() yo: Sesion): Promise<SolicitudMenor[]> {
    const lista = await this.equipo.menores();
    await this.registro.anotar(this.db, yo, {
      accion: 'Consultó las solicitudes de menores',
      detalle: `${lista.length} en la lista`,
    });
    return lista;
  }

  @Post('menores/:id/reenviar')
  @SoloAdministracion()
  @HttpCode(HttpStatus.NO_CONTENT)
  async reenviar(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() yo: Sesion,
  ): Promise<void> {
    await this.limites.exigir('reenviar-acudiente', id, LIMITE_REENVIAR);
    await this.equipo.reenviarAcudiente(id);
    await this.registro.anotar(this.db, yo, {
      accion: 'Reenvió el enlace a un acudiente',
      detalle: `Solicitud ${id.slice(0, 8)}`,
    });
  }

  // --- Equipo ---

  @Get('equipo')
  @SoloAdministracion()
  miembros(@SesionActual() { usuarioId }: Sesion): Promise<Miembro[]> {
    return this.equipo.miembros(usuarioId);
  }

  @Post('equipo')
  @SoloAdministracion()
  @HttpCode(HttpStatus.NO_CONTENT)
  async nombrar(
    @Body({ schema: nombrarSchema }) { nombreUsuario, contrasena }: Nombrar,
    @SesionActual() yo: Sesion,
  ): Promise<void> {
    await this.cuentas.exigirContrasena(yo, contrasena);
    const nuevo = await this.equipo.nombrar({ nombreUsuario }, 'moderador');
    await this.registro.anotar(this.db, yo, {
      accion: 'Nombró a alguien para moderar',
      detalle: `@${nuevo.nombreUsuario}`,
    });
    const correo = await this.directorio.correoParaAvisar(nuevo.id);
    if (correo)
      await this.correos.enviar(this.textos.nombradoModerador(correo));
  }

  @Delete('equipo/:id')
  @SoloAdministracion()
  @HttpCode(HttpStatus.NO_CONTENT)
  async quitar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: soloContrasenaSchema }) { contrasena }: SoloContrasena,
    @SesionActual() yo: Sesion,
  ): Promise<void> {
    if (id === yo.usuarioId) throw new NotFoundException();
    await this.cuentas.exigirContrasena(yo, contrasena);
    const nombre = await this.equipo.quitar(id);
    await this.registro.anotar(this.db, yo, {
      accion: 'Quitó el permiso de moderar',
      detalle: `@${nombre}`,
    });
  }
}
