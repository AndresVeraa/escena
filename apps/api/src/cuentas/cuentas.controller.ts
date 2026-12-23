import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  cambiarContrasenaSchema,
  cambiarCorreoSchema,
  datosAcudienteSchema,
  editarCuentaSchema,
  eliminarCuentaSchema,
  ingresoSchema,
  registroSchema,
  restablecerSchema,
  soloCorreoSchema,
  soloTokenSchema,
  type CambiarContrasena,
  type CambiarCorreo,
  type DatosAcudiente,
  type EditarCuenta,
  type EliminarCuenta,
  type Ingreso,
  type MiCuenta,
  type Registro,
  type RespuestaRegistro,
  type Restablecer,
  type SoloCorreo,
  type SoloToken,
} from '@escena/tipos';
import {
  PermiteCuentaInactiva,
  SesionActual,
  type Sesion,
} from '../comun/acceso/sesion.js';
import { Publica } from '../comun/publica.decorator.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { AcudientesService } from './acudientes.service.js';
import { CuentasService } from './cuentas.service.js';

@Controller('cuentas')
export class CuentasController {
  constructor(
    private readonly cuentas: CuentasService,
    private readonly acudientes: AcudientesService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  // --- Rutas públicas declaradas: se usan antes de tener sesión ---

  @Publica()
  @Get('registro')
  estadoRegistro(): { abierto: boolean } {
    return { abierto: this.entorno.REGISTRO_ABIERTO };
  }

  @Publica()
  @Post('registro')
  @HttpCode(HttpStatus.ACCEPTED)
  registrar(
    @Body({ schema: registroSchema }) datos: Registro,
    @Req() peticion: Request,
  ): Promise<RespuestaRegistro> {
    return this.cuentas.registrar(datos, peticion);
  }

  @Publica()
  @Post('ingresar')
  @HttpCode(HttpStatus.NO_CONTENT)
  ingresar(
    @Body({ schema: ingresoSchema }) datos: Ingreso,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    return this.cuentas.ingresar(datos, peticion, respuesta);
  }

  @Publica()
  @Post('verificar-correo')
  @HttpCode(HttpStatus.NO_CONTENT)
  verificar(
    @Body({ schema: soloTokenSchema }) { token }: SoloToken,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.cuentas.verificarCorreo(token, peticion);
  }

  @Publica()
  @Post('reenviar-confirmacion')
  @HttpCode(HttpStatus.ACCEPTED)
  reenviarConfirmacion(
    @Body({ schema: soloCorreoSchema }) { correo }: SoloCorreo,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.cuentas.reenviarConfirmacion(correo, peticion);
  }

  @Publica()
  @Post('recuperar')
  @HttpCode(HttpStatus.ACCEPTED)
  recuperar(
    @Body({ schema: soloCorreoSchema }) { correo }: SoloCorreo,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.cuentas.pedirRecuperacion(correo, peticion);
  }

  @Publica()
  @Post('restablecer')
  @HttpCode(HttpStatus.NO_CONTENT)
  restablecer(
    @Body({ schema: restablecerSchema }) datos: Restablecer,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.cuentas.restablecer(datos, peticion);
  }

  // --- Mi cuenta. También con la cuenta pendiente o bloqueada: son sus datos ---

  @PermiteCuentaInactiva()
  @Get('yo')
  yo(@SesionActual() sesion: Sesion): Promise<MiCuenta> {
    return this.cuentas.miCuenta(sesion);
  }

  @PermiteCuentaInactiva()
  @Post('salir')
  @HttpCode(HttpStatus.NO_CONTENT)
  salir(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    return this.cuentas.salir(peticion, respuesta);
  }

  @PermiteCuentaInactiva()
  @Get('yo/datos')
  @Header('Content-Disposition', 'attachment; filename="mis-datos-escena.json"')
  misDatos(@SesionActual() sesion: Sesion) {
    return this.cuentas.misDatos(sesion);
  }

  @PermiteCuentaInactiva()
  @Delete('yo')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(
    @SesionActual() sesion: Sesion,
    @Body({ schema: eliminarCuentaSchema }) { contrasena }: EliminarCuenta,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    return this.cuentas.eliminar(sesion, contrasena, peticion, respuesta);
  }

  @PermiteCuentaInactiva()
  @Post('yo/acudiente/reenviar')
  @HttpCode(HttpStatus.NO_CONTENT)
  reenviarAcudiente(@SesionActual() sesion: Sesion): Promise<void> {
    return this.acudientes.reenviar(sesion);
  }

  @PermiteCuentaInactiva()
  @Post('yo/acudiente')
  @HttpCode(HttpStatus.NO_CONTENT)
  cambiarAcudiente(
    @SesionActual() sesion: Sesion,
    @Body({ schema: datosAcudienteSchema }) datos: DatosAcudiente,
  ): Promise<void> {
    return this.acudientes.cambiarSolicitud(sesion, datos);
  }

  // --- Solo con la cuenta activa ---

  @Patch('yo')
  editar(
    @SesionActual() sesion: Sesion,
    @Body({ schema: editarCuentaSchema }) cambios: EditarCuenta,
  ): Promise<MiCuenta> {
    return this.cuentas.editar(sesion, cambios);
  }

  @Post('yo/contrasena')
  @HttpCode(HttpStatus.NO_CONTENT)
  cambiarContrasena(
    @SesionActual() sesion: Sesion,
    @Body({ schema: cambiarContrasenaSchema }) datos: CambiarContrasena,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    return this.cuentas.cambiarContrasena(sesion, datos, peticion, respuesta);
  }

  @Post('yo/correo')
  @HttpCode(HttpStatus.ACCEPTED)
  cambiarCorreo(
    @SesionActual() sesion: Sesion,
    @Body({ schema: cambiarCorreoSchema }) datos: CambiarCorreo,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.cuentas.cambiarCorreo(sesion, datos, peticion);
  }
}
