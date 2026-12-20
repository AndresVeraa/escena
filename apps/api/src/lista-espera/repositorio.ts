import type { VersionConsentimientoListaEspera } from '@escena/tipos';

/** Una inscripción con su prueba de consentimiento (Ley 1581 de 2012). */
export type Inscripcion = {
  correo: string;
  fecha: Date;
  ip: string;
  /** La persona marcó "Tengo 18 años o más". */
  confirmaMayorDeEdad: true;
  /** Textos exactos de las dos casillas que la persona marcó. */
  textosAceptados: { edad: string; autorizacion: string };
  versionConsentimiento: VersionConsentimientoListaEspera;
  /** "sin_confirmar" hasta que exista la doble confirmación por correo (Resend). */
  estado: 'sin_confirmar';
};

export interface RepositorioListaEspera {
  /** Guarda la inscripción si el correo no está; si ya está, no hace nada. */
  guardarSiNoExiste(inscripcion: Inscripcion): Promise<void>;
  /** true si guarda en una base de datos real. */
  readonly persistente: boolean;
}

export const REPOSITORIO_LISTA_ESPERA = Symbol('REPOSITORIO_LISTA_ESPERA');
