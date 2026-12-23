import { Inject, Injectable } from '@nestjs/common';
import {
  TEXTOS_CONSENTIMIENTO_LISTA_ESPERA,
  type SolicitudListaEspera,
} from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Limites } from '../comun/limites/limites.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { inscripciones } from './tablas.js';

@Injectable()
export class ListaEsperaService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ENTORNO) private readonly entorno: Entorno,
    private readonly limites: Limites,
  ) {}

  async inscribir(solicitud: SolicitudListaEspera, ip: string): Promise<void> {
    // 1. Límite por IP (cuenta también los intentos de bots).
    await this.limites.exigir('lista-espera', ip, {
      maximo: this.entorno.LISTA_ESPERA_MAX_POR_IP,
      minutos: this.entorno.LISTA_ESPERA_VENTANA_MINUTOS,
    });

    // 2. Campo trampa lleno: es un bot. Se responde igual que siempre, pero no se guarda nada.
    if (solicitud.sitioWeb !== '') return;

    // 3. Se guarda la prueba del consentimiento (edad y autorización). Los textos los pone
    //    el servidor según la versión, nunca se toman del navegador. Si el correo ya
    //    estaba, no se cambia nada.
    const version = solicitud.versionConsentimiento;
    await this.db
      .insert(inscripciones)
      .values({
        correo: solicitud.correo,
        fecha: new Date(),
        ip,
        confirmaMayorDeEdad: solicitud.mayorDeEdad,
        textosAceptados: { ...TEXTOS_CONSENTIMIENTO_LISTA_ESPERA[version] },
        versionConsentimiento: version,
      })
      .onConflictDoNothing({ target: inscripciones.correo });
  }
}
