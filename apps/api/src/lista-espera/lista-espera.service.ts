import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  TEXTOS_CONSENTIMIENTO_LISTA_ESPERA,
  type SolicitudListaEspera,
} from '@escena/tipos';
import {
  LIMITADOR_LISTA_ESPERA,
  type Limitador,
} from '../comun/limitador/limitador.js';
import {
  REPOSITORIO_LISTA_ESPERA,
  type RepositorioListaEspera,
} from './repositorio.js';

@Injectable()
export class ListaEsperaService {
  constructor(
    @Inject(LIMITADOR_LISTA_ESPERA) private readonly limitador: Limitador,
    @Inject(REPOSITORIO_LISTA_ESPERA)
    private readonly repositorio: RepositorioListaEspera,
  ) {}

  async inscribir(solicitud: SolicitudListaEspera, ip: string): Promise<void> {
    // 1. Límite por IP (cuenta también los intentos de bots).
    if (!(await this.limitador.consumir(ip))) {
      throw new HttpException(
        'Hiciste muchos intentos. Espera unos minutos y vuelve a intentarlo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // 2. Campo trampa lleno: es un bot. Se responde igual que siempre, pero no se guarda nada.
    if (solicitud.sitioWeb !== '') return;

    // 3. Se guarda la prueba del consentimiento (edad y autorización). Los textos los pone
    //    el servidor según la versión, nunca se toman del navegador.
    await this.repositorio.guardarSiNoExiste({
      correo: solicitud.correo,
      fecha: new Date(),
      ip,
      confirmaMayorDeEdad: solicitud.mayorDeEdad,
      textosAceptados: {
        ...TEXTOS_CONSENTIMIENTO_LISTA_ESPERA[solicitud.versionConsentimiento],
      },
      versionConsentimiento: solicitud.versionConsentimiento,
      estado: 'sin_confirmar',
    });
  }
}
