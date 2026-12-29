import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CodigoFundador,
  PorVerificar,
  ResolverVerificacion,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { MusicaService } from '../catalogo/musica.service.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import { CreadoresService } from '../creadores/creadores.service.js';
import { EquipoService } from '../cuentas/equipo.service.js';
import { InvitacionesService } from '../invitaciones/invitaciones.module.js';
import { RegistroService, type Quien } from './registro.service.js';

/** Revisar a quien pide cuenta de creador, y los códigos de los fundadores. */
@Injectable()
export class VerificacionesService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly perfiles: PerfilService,
    private readonly musica: MusicaService,
    private readonly creadores: CreadoresService,
    private readonly invitaciones: InvitacionesService,
    private readonly equipo: EquipoService,
    private readonly registro: RegistroService,
  ) {}

  async pendientes(): Promise<PorVerificar[]> {
    const filas = (await this.perfiles.pendientes()).slice(0, 50);
    const ids = filas.flatMap((a) => (a.usuarioId ? [a.usuarioId] : []));
    const [nombres, confirmaron] = await Promise.all([
      this.equipo.nombres(ids),
      this.equipo.confirmaronSerCreador(ids),
    ]);
    return Promise.all(
      filas.map(async (a) => ({
        id: a.id,
        slug: a.slug,
        nombre: a.nombre,
        usuario: nombres.get(a.usuarioId ?? '') ?? '',
        ciudad: a.ciudad,
        generos: a.generos,
        roles: a.roles,
        biografia: a.biografia ?? a.biografiaCorta ?? '',
        enlaces: a.enlaces,
        fotoUrl: await this.perfiles.foto(a),
        verificacion: a.verificacion,
        creado: a.creadoEn.toISOString(),
        confirmo: confirmaron.get(a.usuarioId ?? '')?.toISOString() ?? null,
        canciones: (await this.musica.paraVerificar(a.id)).map((c) => ({
          titulo: c.titulo,
          segundos: c.segundos,
          url: `/api/moderacion/creadores/${a.id}/canciones/${c.id}`,
        })),
      })),
    );
  }

  /** Solo mientras espera la verificación: después, su música ya es pública. */
  async audio(artistaId: string, cancionId: string): Promise<string> {
    const a = await this.perfiles.porId(artistaId);
    const cancion =
      a?.verificacion === 'pendiente'
        ? (await this.musica.paraVerificar(artistaId)).find(
            (c) => c.id === cancionId,
          )
        : undefined;
    if (!cancion) throw new NotFoundException();
    return cancion.clave;
  }

  async resolver(
    artistaId: string,
    d: ResolverVerificacion,
    yo: Quien,
  ): Promise<void> {
    const a = await this.perfiles.porId(artistaId);
    if (!a) throw new NotFoundException('Ese perfil ya no existe.');
    if (a.verificacion !== 'pendiente')
      throw new ConflictException('Otra persona ya decidió sobre este perfil.');
    if (d.aprueba) await this.creadores.verificar(a.slug);
    else await this.creadores.rechazar(a.slug, d.explicacion);
    await this.registro.anotar(this.db, yo, {
      accion: d.aprueba
        ? 'Verificó un perfil de creador'
        : 'Pidió cambios a un perfil de creador',
      detalle: `/${a.slug}`,
    });
  }

  async codigos(): Promise<CodigoFundador[]> {
    const filas = await this.invitaciones.listar();
    const nombres = await this.equipo.nombres(
      filas
        .flatMap((c) => [c.usadoPor, c.reservadoPor])
        .filter((id) => id !== null),
    );
    return filas.reverse().map((c) => ({
      id: c.id,
      nota: c.nota,
      creado: c.creado.toISOString(),
      venceEn: c.venceEn.toISOString(),
      usadoEn: c.usadoEn?.toISOString() ?? null,
      usadoPor: nombres.get(c.usadoPor ?? '') ?? null,
      reservadoPor: nombres.get(c.reservadoPor ?? '') ?? null,
    }));
  }

  async crearCodigo(nota: string, yo: Quien): Promise<{ codigo: string }> {
    const codigo = await this.invitaciones.crear(nota);
    await this.registro.anotar(this.db, yo, {
      accion: 'Creó un código de fundador',
    });
    return { codigo };
  }
}
