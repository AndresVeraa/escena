import { setTimeout as esperar } from 'node:timers/promises';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { APIError } from 'better-auth/api';
import { and, eq, ne } from 'drizzle-orm';
import {
  calcularEdad,
  EDAD_MINIMA,
  MAYORIA_DE_EDAD,
  necesitaAcudiente,
  TEXTOS_CONSENTIMIENTO_REGISTRO,
  type CambiarContrasena,
  type CambiarCorreo,
  type CodigoError,
  type EditarCuenta,
  type Ingreso,
  type MiCuenta,
  type Registro,
  type RespuestaRegistro,
  type Restablecer,
  type Terminos,
} from '@escena/tipos';
import {
  BASE_DATOS,
  esValorRepetido,
  type BaseDatos,
} from '../base-datos/base-datos.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { DIRECCION_OCUPADA } from '../catalogo/perfil.service.js';
import type { Sesion } from '../comun/acceso/sesion.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { huella, SECRETO } from '../config/secreto.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import type { TextosCorreos } from '../correos/textos.js';
import {
  codigoInvalido,
  InvitacionesService,
} from '../invitaciones/invitaciones.module.js';
import { AcudientesService } from './acudientes.service.js';
import { DosPasosService } from './dos-pasos.service.js';
import {
  AUTENTICACION,
  encabezadosPara,
  ipDe,
  type Autenticacion,
} from './autenticacion.js';
import { copiarCookies, estadoVisible } from './lector-sesion.js';
import {
  accesos,
  acudientes,
  consentimientos,
  pruebasConservadas,
  sesiones,
  usuarios,
} from './tablas.js';
import { TEXTOS_CORREOS } from './textos-correos.js';

/** null mientras el abogado no entregue el texto. */
export const TERMINOS_VIGENTES = Symbol('TERMINOS_VIGENTES');

const REGLAS = {
  registroPorIp: { maximo: 10, minutos: 60 },
  ingresoPorIp: { maximo: 30, minutos: 15 },
  /** Fallos seguidos con un mismo correo desde una misma IP: bloqueo de 15 minutos. */
  ingresoPorCorreoEIp: { maximo: 5, minutos: 15 },
  /** Con muchas IP a la vez contra una sola cuenta. */
  ingresoPorCorreo: { maximo: 30, minutos: 15 },
  correosPorIp: { maximo: 10, minutos: 60 },
  correosPorDestino: { maximo: 3, minutos: 60 },
  enlacesPorIp: { maximo: 30, minutos: 15 },
  /** Preguntas por la contraseña con la sesión abierta (cambiar correo, eliminar…). */
  contrasenaPorCuenta: { maximo: 5, minutos: 15 },
} satisfies Record<string, Regla>;

const NOMBRE_OCUPADO = {
  message: 'Ese nombre de usuario ya está en uso. Prueba con otro.',
  codigo: 'nombre-ocupado' satisfies CodigoError,
};
const CONTRASENA_INCORRECTA = {
  message: 'La contraseña no es correcta.',
  codigo: 'contrasena-incorrecta' satisfies CodigoError,
};
const ENLACE_INVALIDO = {
  message: 'Este enlace ya se usó o venció. Pide uno nuevo.',
  codigo: 'enlace-invalido' satisfies CodigoError,
};

@Injectable()
export class CuentasService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ENTORNO) private readonly entorno: Entorno,
    @Inject(SECRETO) private readonly secreto: string,
    @Inject(AUTENTICACION) private readonly auth: Autenticacion,
    @Inject(CORREOS) private readonly correos: EnviadorCorreos,
    @Inject(TEXTOS_CORREOS) private readonly textos: TextosCorreos,
    private readonly limites: Limites,
    private readonly acudientes: AcudientesService,
    private readonly catalogo: CatalogoService,
    private readonly datosPersonales: DatosPersonales,
    private readonly dosPasos: DosPasosService,
    private readonly invitaciones: InvitacionesService,
    @Inject(TERMINOS_VIGENTES) private readonly terminos: Terminos | null,
  ) {}

  // -------------------------------------------------------------------------
  // Registro
  // -------------------------------------------------------------------------

  async registrar(
    datos: Registro,
    peticion: Request,
  ): Promise<RespuestaRegistro> {
    if (this.entorno.REGISTRO_ABIERTO === 'no') {
      throw new ForbiddenException({
        message: 'Todavía no abrimos el registro.',
        codigo: 'registro-cerrado' satisfies CodigoError,
      });
    }
    const ip = ipDe(peticion);
    await this.limites.exigir('registro', ip, REGLAS.registroPorIp);

    // La edad la calcula el servidor. Con menos de 14 años no se guarda nada.
    const edad = calcularEdad(datos.fechaNacimiento);
    if (edad < EDAD_MINIMA) {
      throw new BadRequestException(
        `Para tener una cuenta en Escena necesitas al menos ${EDAD_MINIMA} años.`,
      );
    }
    const esMenor = necesitaAcudiente(edad);
    // Tampoco se guarda nada: ni siquiera que lo intentó.
    if (esMenor && !this.entorno.REGISTRO_MENORES) {
      throw new ForbiddenException({
        message:
          'Por ahora, Escena es solo para mayores de 18 años. No guardamos tus datos.',
        codigo: 'solo-adultos' satisfies CodigoError,
      });
    }
    if (esMenor !== (datos.acudiente !== undefined)) {
      throw new BadRequestException(
        esMenor
          ? 'Faltan los datos de tu acudiente.'
          : 'Revisa los datos del formulario.',
      );
    }
    if (this.terminos && datos.terminos !== this.terminos.version)
      throw new BadRequestException(
        'Falta aceptar los términos de uso. Recarga la página e inténtalo de nuevo.',
      );
    const anterior = await this.comprobarCodigo(datos.codigo);
    await this.exigirNombreLibre(datos.nombreUsuario, anterior);

    // La respuesta y su duración son iguales exista o no el correo: no se revela a nadie.
    await this.conTiempoParejo(async () => {
      const contexto = await this.auth.$context;
      const hash = await contexto.password.hash(datos.contrasena);
      const [existente] = await this.db
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(eq(usuarios.email, datos.correo));
      if (existente && existente.id !== anterior)
        await this.avisarCuentaExistente(datos.correo);
      else await this.crearCuenta(datos, hash, esMenor, ip);
    });
    return { siguiente: esMenor ? 'esperar-acudiente' : 'confirmar-correo' };
  }

  /**
   * El código tiene que existir y estar libre. Si lo apartó una cuenta que nunca confirmó su
   * correo (por ejemplo, lo escribió mal), devuelve esa cuenta: la nueva la reemplaza.
   */
  private async comprobarCodigo(
    codigo: string | undefined,
  ): Promise<string | undefined> {
    if (!codigo) {
      if (this.entorno.REGISTRO_ABIERTO === 'si') return undefined;
      throw new BadRequestException({
        message: 'Escribe tu código de fundador.',
        codigo: 'codigo-invalido' satisfies CodigoError,
      });
    }
    const invitacion = await this.invitaciones.buscar(codigo);
    if (!invitacion) throw codigoInvalido();
    if (!invitacion.reservadoPor) return undefined;
    const [sinConfirmar] = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(
        and(
          eq(usuarios.id, invitacion.reservadoPor),
          eq(usuarios.emailVerified, false),
        ),
      );
    if (!sinConfirmar) throw codigoInvalido();
    return sinConfirmar.id;
  }

  /** Aparta el código dentro de la transacción: dos registros a la vez no lo comparten. */
  private async tomarCodigo(tx: BaseDatos, codigo: string): Promise<string> {
    const invitacion = await this.invitaciones.bloquear(tx, codigo);
    if (!invitacion) throw codigoInvalido();
    if (invitacion.reservadoPor) {
      const borradas = await tx
        .delete(usuarios)
        .where(
          and(
            eq(usuarios.id, invitacion.reservadoPor),
            eq(usuarios.emailVerified, false),
          ),
        )
        .returning({ id: usuarios.id });
      if (borradas.length === 0) throw codigoInvalido();
    }
    return invitacion.id;
  }

  private async crearCuenta(
    datos: Registro,
    hash: string,
    esMenor: boolean,
    ip: string,
  ): Promise<void> {
    let avisarAcudiente: (() => Promise<void>) | undefined;
    try {
      // Todo o nada: no puede existir una cuenta sin la prueba de su consentimiento.
      avisarAcudiente = await this.db.transaction(async (transaccion) => {
        const tx = transaccion as BaseDatos;
        const invitacionId = datos.codigo
          ? await this.tomarCodigo(tx, datos.codigo)
          : null;
        const [usuario] = await tx
          .insert(usuarios)
          .values({
            name: datos.nombreUsuario,
            email: datos.correo,
            fechaNacimiento: datos.fechaNacimiento,
            estado: esMenor ? 'pendiente' : 'activa',
            perfilPrivado: esMenor,
          })
          .returning({ id: usuarios.id });
        const usuarioId = usuario!.id;
        if (invitacionId)
          await this.invitaciones.apartar(tx, invitacionId, usuarioId);
        await tx.insert(accesos).values({
          userId: usuarioId,
          accountId: usuarioId,
          providerId: 'credential',
          password: hash,
        });
        await tx.insert(consentimientos).values({
          usuarioId,
          tipo: 'registro',
          version: datos.versionConsentimiento,
          textos: {
            ...TEXTOS_CONSENTIMIENTO_REGISTRO[datos.versionConsentimiento],
          },
          fecha: new Date(),
          ip,
        });
        if (this.terminos)
          await tx.insert(consentimientos).values({
            usuarioId,
            tipo: 'terminos',
            version: this.terminos.version,
            textos: { casilla: this.terminos.casilla },
            fecha: new Date(),
            ip,
          });
        if (!datos.acudiente) return undefined;
        return this.acudientes.prepararSolicitud(
          transaccion,
          { id: usuarioId, nombreUsuario: datos.nombreUsuario },
          datos.acudiente,
        );
      });
    } catch (e) {
      // Dos registros al mismo tiempo: gana el primero.
      if (esValorRepetido(e, 'usuarios_nombre_usuario_unique'))
        throw new ConflictException(NOMBRE_OCUPADO);
      if (!esValorRepetido(e, 'usuarios_correo_unique')) throw e;
      await this.avisarCuentaExistente(datos.correo);
      return;
    }
    await this.auth.api.sendVerificationEmail({
      body: { email: datos.correo },
    });
    await avisarAcudiente?.();
  }

  private async avisarCuentaExistente(correo: string): Promise<void> {
    // Con tope, para que nadie use el registro para llenar de correos a otra persona.
    if (await this.puedeEscribirA(correo))
      await this.correos.enviar(this.textos.yaTienesCuenta(correo));
  }

  private puedeEscribirA(correo: string): Promise<boolean> {
    return this.limites.consumir(
      'correo-destino',
      correo,
      REGLAS.correosPorDestino,
    );
  }

  /** El nombre es público, así que sí se puede decir si está ocupado. */
  private async exigirNombreLibre(
    nombre: string,
    salvoUsuarioId?: string,
  ): Promise<void> {
    const [ocupado] = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(
        and(
          eq(usuarios.name, nombre),
          salvoUsuarioId ? ne(usuarios.id, salvoUsuarioId) : undefined,
        ),
      );
    // Tampoco el de un artista: serviría para hacerse pasar por él.
    if (ocupado || (await this.catalogo.existeArtista(nombre)))
      throw new ConflictException(NOMBRE_OCUPADO);
  }

  /** La dirección de un perfil no puede ser el nombre de usuario de otra persona. */
  async exigirDireccionLibre(
    direccion: string,
    usuarioId: string,
  ): Promise<void> {
    try {
      await this.exigirNombreLibre(direccion, usuarioId);
    } catch (e) {
      if (!(e instanceof ConflictException)) throw e;
      throw new ConflictException(DIRECCION_OCUPADA);
    }
  }

  /** Cambia el rol y guarda la prueba de lo que confirmó, en la misma transacción. */
  async hacerCreador(
    tx: BaseDatos,
    usuarioId: string,
    prueba: { version: string; textos: Record<string, string>; ip: string },
  ): Promise<void> {
    const [u] = await tx
      .update(usuarios)
      .set({ rol: 'artista', updatedAt: new Date() })
      .where(and(eq(usuarios.id, usuarioId), eq(usuarios.rol, 'fan')))
      .returning({ id: usuarios.id });
    if (!u) throw new ConflictException('Esta cuenta ya no es de oyente.');
    await tx
      .insert(consentimientos)
      .values({ ...prueba, usuarioId, tipo: 'creador', fecha: new Date() });
  }

  async rotarSesion(peticion: Request, respuesta: Response): Promise<void> {
    const { headers } = await this.auth.api.rotarSesion({
      headers: encabezadosPara(peticion),
      returnHeaders: true,
    });
    copiarCookies(headers, respuesta);
  }

  // -------------------------------------------------------------------------
  // Entrar, salir y enlaces de correo
  // -------------------------------------------------------------------------

  async ingresar(
    datos: Ingreso,
    peticion: Request,
    respuesta: Response,
  ): Promise<void> {
    const ip = ipDe(peticion);
    const correoEIp = `${datos.correo}|${ip}`;
    await this.limites.exigir('ingreso-ip', ip, REGLAS.ingresoPorIp);
    await this.limites.exigir(
      'ingreso-correo-ip',
      correoEIp,
      REGLAS.ingresoPorCorreoEIp,
    );
    await this.limites.exigir(
      'ingreso-correo',
      datos.correo,
      REGLAS.ingresoPorCorreo,
    );
    try {
      const { headers, response } = await this.auth.api.signInEmail({
        body: { email: datos.correo, password: datos.contrasena },
        headers: encabezadosPara(peticion),
        returnHeaders: true,
      });
      if ('twoFactorRedirect' in response)
        await this.dosPasos.completarIngreso(
          datos,
          headers,
          peticion,
          respuesta,
        );
      else copiarCookies(headers, respuesta);
    } catch (e) {
      if (!(e instanceof APIError) || e.statusCode >= 500) throw e;
      // Solo llega aquí si la contraseña era correcta.
      if (e.body?.code === 'EMAIL_NOT_VERIFIED') {
        throw new ForbiddenException({
          message: 'Falta confirmar tu correo.',
          codigo: 'correo-sin-confirmar' satisfies CodigoError,
        });
      }
      throw new UnauthorizedException(
        'El correo o la contraseña no son correctos.',
      );
    }
    await this.limites.reiniciar('ingreso-correo-ip', correoEIp);
    await this.limites.reiniciar('ingreso-correo', datos.correo);
  }

  async salir(peticion: Request, respuesta: Response): Promise<void> {
    const { headers } = await this.auth.api.signOut({
      headers: encabezadosPara(peticion),
      returnHeaders: true,
    });
    copiarCookies(headers, respuesta);
  }

  /** Reenvía el enlace para confirmar el correo. Responde igual exista o no la cuenta. */
  async reenviarConfirmacion(correo: string, peticion: Request): Promise<void> {
    await this.enviarSinRevelar(correo, peticion, () =>
      this.auth.api.sendVerificationEmail({ body: { email: correo } }),
    );
  }

  async pedirRecuperacion(correo: string, peticion: Request): Promise<void> {
    await this.enviarSinRevelar(correo, peticion, () =>
      this.auth.api.requestPasswordReset({ body: { email: correo } }),
    );
  }

  /** Al pasar el tope por destinatario se deja de enviar en silencio: no se revela nada. */
  private async enviarSinRevelar(
    correo: string,
    peticion: Request,
    enviar: () => Promise<unknown>,
  ): Promise<void> {
    await this.limites.exigir(
      'correos-ip',
      ipDe(peticion),
      REGLAS.correosPorIp,
    );
    await this.conTiempoParejo(async () => {
      if (await this.puedeEscribirA(correo)) await enviar();
    });
  }

  async restablecer(datos: Restablecer, peticion: Request): Promise<void> {
    await this.limites.exigir('enlaces', ipDe(peticion), REGLAS.enlacesPorIp);
    await this.conEnlace(() =>
      this.auth.api.resetPassword({
        body: { token: datos.token, newPassword: datos.contrasena },
      }),
    );
  }

  /** Confirma el correo del registro o el de un cambio de correo. */
  async verificarCorreo(token: string, peticion: Request): Promise<void> {
    await this.limites.exigir('enlaces', ipDe(peticion), REGLAS.enlacesPorIp);
    await this.conEnlace(() =>
      this.auth.api.verifyEmail({
        query: { token },
        headers: encabezadosPara(peticion),
      }),
    );
  }

  private async conEnlace(accion: () => Promise<unknown>): Promise<void> {
    try {
      await accion();
    } catch (e) {
      if (
        (e instanceof APIError && e.statusCode < 500) ||
        // El correo nuevo lo tomó otra cuenta mientras tanto.
        esValorRepetido(e, 'usuarios_correo_unique')
      )
        throw new BadRequestException(ENLACE_INVALIDO);
      throw e;
    }
  }

  // -------------------------------------------------------------------------
  // Mi cuenta: todo parte de la sesión, nunca de un id que mande el cliente
  // -------------------------------------------------------------------------

  async miCuenta(sesion: Sesion): Promise<MiCuenta> {
    const [fila] = await this.db
      .select({ u: usuarios, a: acudientes })
      .from(usuarios)
      .leftJoin(acudientes, eq(acudientes.usuarioId, usuarios.id))
      .where(eq(usuarios.id, sesion.usuarioId));
    if (!fila) throw new UnauthorizedException();
    const { u, a } = fila;
    return {
      nombreUsuario: u.name,
      correo: u.email,
      rol: u.rol,
      estado: estadoVisible(u),
      dosPasos: u.dosPasos,
      suspendidaHasta: u.suspendida
        ? (u.suspendidaHasta?.toISOString() ?? null)
        : null,
      esMenor: calcularEdad(u.fechaNacimiento) < MAYORIA_DE_EDAD,
      mostrarExplicito: u.mostrarExplicito,
      borrarEn: u.borrarEn?.toISOString() ?? null,
      acudiente: a && {
        nombre: a.nombre,
        correo: a.correo,
        parentesco: a.parentesco,
        estado: a.estado,
        venceEn:
          a.estado === 'pendiente'
            ? (a.tokenVenceEn?.toISOString() ?? null)
            : null,
      },
    };
  }

  async editar(sesion: Sesion, cambios: EditarCuenta): Promise<MiCuenta> {
    if (
      cambios.mostrarExplicito &&
      calcularEdad(sesion.fechaNacimiento) < MAYORIA_DE_EDAD
    ) {
      throw new ForbiddenException(
        'El contenido explícito es solo para mayores de 18 años.',
      );
    }
    if (cambios.nombreUsuario)
      await this.exigirNombreLibre(cambios.nombreUsuario, sesion.usuarioId);
    try {
      await this.db
        .update(usuarios)
        .set({
          name: cambios.nombreUsuario,
          mostrarExplicito: cambios.mostrarExplicito,
          updatedAt: new Date(),
        })
        .where(eq(usuarios.id, sesion.usuarioId));
    } catch (e) {
      if (esValorRepetido(e, 'usuarios_nombre_usuario_unique'))
        throw new ConflictException(NOMBRE_OCUPADO);
      throw e;
    }
    return this.miCuenta(sesion);
  }

  /** Para lo delicado: aunque la sesión esté abierta, se pregunta otra vez. */
  async exigirContrasena(
    sesion: Pick<Sesion, 'usuarioId'>,
    contrasena: string,
  ): Promise<void> {
    await this.limites.exigir(
      'contrasena-cuenta',
      sesion.usuarioId,
      REGLAS.contrasenaPorCuenta,
    );
    const [acceso] = await this.db
      .select({ hash: accesos.password })
      .from(accesos)
      .where(
        and(
          eq(accesos.userId, sesion.usuarioId),
          eq(accesos.providerId, 'credential'),
        ),
      );
    const contexto = await this.auth.$context;
    const correcta =
      acceso?.hash &&
      (await contexto.password.verify({
        hash: acceso.hash,
        password: contrasena,
      }));
    // 403 y no 401: la sesión sigue siendo válida.
    if (!correcta) throw new ForbiddenException(CONTRASENA_INCORRECTA);
    await this.limites.reiniciar('contrasena-cuenta', sesion.usuarioId);
  }

  async cambiarContrasena(
    sesion: Sesion,
    datos: CambiarContrasena,
    peticion: Request,
    respuesta: Response,
  ): Promise<void> {
    await this.exigirContrasena(sesion, datos.actual);
    // Cierra todas las sesiones y abre una nueva para este equipo.
    const { headers } = await this.auth.api.changePassword({
      body: {
        currentPassword: datos.actual,
        newPassword: datos.nueva,
        revokeOtherSessions: true,
      },
      headers: encabezadosPara(peticion),
      returnHeaders: true,
    });
    copiarCookies(headers, respuesta);
    await this.correos.enviar(this.textos.contrasenaCambiada(sesion.correo));
  }

  /** El correo solo cambia cuando se abre el enlace que llega al correo nuevo. */
  async cambiarCorreo(
    sesion: Sesion,
    datos: CambiarCorreo,
    peticion: Request,
  ): Promise<void> {
    await this.exigirContrasena(sesion, datos.contrasena);
    if (datos.correo === sesion.correo)
      throw new BadRequestException('Ese ya es tu correo.');
    await this.enviarSinRevelar(datos.correo, peticion, () =>
      this.auth.api.changeEmail({
        body: { newEmail: datos.correo },
        headers: encabezadosPara(peticion),
      }),
    );
    await this.correos.enviar(this.textos.cambioCorreoPedido(sesion.correo));
  }

  /** Copia de todo lo que Escena guarda de quien la pide (Ley 1581 de 2012). */
  async misDatos(sesion: Sesion) {
    const suyo = sesion.usuarioId;
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, suyo));
    if (!u) throw new UnauthorizedException();
    const [a] = await this.db
      .select()
      .from(acudientes)
      .where(eq(acudientes.usuarioId, suyo));
    const pruebas = await this.db
      .select()
      .from(consentimientos)
      .where(eq(consentimientos.usuarioId, suyo));
    const abiertas = await this.db
      .select()
      .from(sesiones)
      .where(eq(sesiones.userId, suyo));
    return {
      generadoEn: new Date().toISOString(),
      cuenta: {
        nombreUsuario: u.name,
        correo: u.email,
        correoConfirmado: u.emailVerified,
        fechaNacimiento: u.fechaNacimiento,
        tipoDeCuenta: u.rol,
        estado: estadoVisible(u),
        verificacionEnDosPasos: u.dosPasos,
        mostrarContenidoExplicito: u.mostrarExplicito,
        perfilPrivado: u.perfilPrivado,
        creadaEn: u.createdAt,
      },
      acudiente: a
        ? {
            nombre: a.nombre,
            correo: a.correo,
            parentesco: a.parentesco,
            estado: a.estado,
          }
        : null,
      autorizaciones: pruebas.map((p) => ({
        tipo: p.tipo,
        version: p.version,
        textos: p.textos,
        fecha: p.fecha,
        // La IP del acudiente es un dato suyo, no de quien descarga.
        ip: p.acudiente ? undefined : p.ip,
      })),
      sesionesAbiertas: abiertas.map((s) => ({
        desde: s.createdAt,
        ip: s.ipAddress,
        navegador: s.userAgent,
      })),
      ...(await this.datosPersonales.de(suyo)),
    };
  }

  async eliminar(
    sesion: Sesion,
    contrasena: string,
    peticion: Request,
    respuesta: Response,
  ): Promise<void> {
    await this.exigirContrasena(sesion, contrasena);
    // Primero se quita la cookie de este equipo; el borrado se lleva las demás sesiones.
    await this.salir(peticion, respuesta);
    await this.borrarCuenta(sesion.usuarioId);
    await this.correos.enviar(this.textos.cuentaEliminada(sesion.correo));
  }

  /**
   * Borra la cuenta y, en cascada, todo lo suyo. Solo queda la prueba mínima de cada
   * autorización: tipo, versión, fecha y una huella del correo de quien la dio.
   */
  async borrarCuenta(usuarioId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [usuario] = await tx
        .select({ correo: usuarios.email })
        .from(usuarios)
        .where(eq(usuarios.id, usuarioId));
      if (!usuario) return;
      const pruebas = await tx
        .select()
        .from(consentimientos)
        .where(eq(consentimientos.usuarioId, usuarioId));
      if (pruebas.length > 0) {
        const borradaEn = new Date();
        await tx.insert(pruebasConservadas).values(
          pruebas.map((p) => ({
            huellaCorreo: huella(
              this.secreto,
              'prueba-consentimiento',
              p.acudiente?.correo ?? usuario.correo,
            ),
            tipo: p.tipo,
            version: p.version,
            fecha: p.fecha,
            borradaEn,
          })),
        );
      }
      await tx.delete(usuarios).where(eq(usuarios.id, usuarioId));
    });
  }

  /**
   * Si una respuesta tardara más cuando el correo existe, el reloj lo delataría.
   * Todas esperan al menos este tiempo.
   */
  private async conTiempoParejo(accion: () => Promise<void>): Promise<void> {
    const minimo = esperar(this.entorno.NODE_ENV === 'test' ? 0 : 1000);
    try {
      await accion();
    } finally {
      await minimo;
    }
  }
}
