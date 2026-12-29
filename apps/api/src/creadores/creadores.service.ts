import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  calcularEdad,
  MAYORIA_DE_EDAD,
  TEXTOS_CONSENTIMIENTO_CREADOR,
  type MiEstudio,
  type SolicitudCreador,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { Eventos } from '../comun/eventos.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import { CuentasService } from '../cuentas/cuentas.service.js';
import { DirectorioService } from '../cuentas/directorio.service.js';
import { TEXTOS_CORREOS } from '../cuentas/textos-correos.js';
import { InvitacionesService } from '../invitaciones/invitaciones.module.js';

const INTENTOS: Regla = { maximo: 10, minutos: 60 };

@Injectable()
export class CreadoresService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly perfiles: PerfilService,
    private readonly invitaciones: InvitacionesService,
    private readonly cuentas: CuentasService,
    private readonly directorio: DirectorioService,
    private readonly limites: Limites,
    private readonly eventos: Eventos,
  ) {}

  /** Convierte una cuenta de oyente en cuenta de creador. */
  async solicitar(
    sesion: Sesion,
    datos: SolicitudCreador,
    ip: string,
    peticion: Request,
    respuesta: Response,
  ): Promise<MiEstudio> {
    if (calcularEdad(sesion.fechaNacimiento) < MAYORIA_DE_EDAD)
      throw new ForbiddenException(
        'Por ahora, las cuentas de creador son para mayores de 18 años.',
      );
    if (sesion.rol !== 'fan')
      throw new ConflictException('Esta cuenta ya no es de oyente.');
    // También frena a quien pruebe códigos al azar.
    await this.limites.exigir('ser-creador', sesion.usuarioId, INTENTOS);
    await this.cuentas.exigirDireccionLibre(datos.direccion, sesion.usuarioId);

    const perfil = await this.db.transaction(async (transaccion) => {
      const tx = transaccion as BaseDatos;
      // El que escribió o, si no, el que usó para crear la cuenta.
      const invitado = await this.invitaciones.gastar(
        tx,
        sesion.usuarioId,
        datos.codigo,
      );
      await this.cuentas.hacerCreador(tx, sesion.usuarioId, {
        version: datos.versionConsentimiento,
        textos: {
          ...TEXTOS_CONSENTIMIENTO_CREADOR[datos.versionConsentimiento],
        },
        ip,
      });
      return this.perfiles.crear(tx, sesion.usuarioId, datos, invitado);
    });
    // Cambió el rol: cookie nueva y las demás sesiones se cierran.
    await this.cuentas.rotarSesion(peticion, respuesta);
    return this.perfiles.resumenEstudio(perfil);
  }

  // --- Para el panel de moderación y el comando del computador ---

  /** false si no existe ese perfil. */
  async verificar(slug: string): Promise<boolean> {
    const antes = (await this.perfiles.pendientes()).some(
      (a) => a.slug === slug,
    );
    const a = await this.perfiles.verificar(slug, 'verificado');
    if (!a) return false;
    if (antes && a.usuarioId) {
      await this.eventos.emitir('creador.verificado', {
        usuarioId: a.usuarioId,
        artistaId: a.id,
      });
      const correo = await this.directorio.correo(a.usuarioId);
      if (correo)
        await this.correos.enviar(this.textos.creadorVerificado(correo));
    }
    return true;
  }

  async rechazar(slug: string, explicacion?: string): Promise<boolean> {
    const a = await this.perfiles.verificar(slug, 'rechazado');
    const correo =
      a?.usuarioId && explicacion
        ? await this.directorio.correoParaAvisar(a.usuarioId)
        : null;
    if (correo)
      await this.correos.enviar(
        this.textos.creadorRechazado(correo, explicacion!),
      );
    return a !== null;
  }
}
