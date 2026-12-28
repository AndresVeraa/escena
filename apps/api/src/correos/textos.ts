import type { Correo } from './correos.js';

/**
 * Los correos de las cuentas. Los enlaces llevan su código después de "#": esa parte
 * no viaja a los servidores, así que no queda en registros ni en el historial de la API.
 */
const NO_FUISTE_TU =
  'Si no fuiste tú, ignora este correo: no pasa nada hasta que alguien abra el enlace.';

export const textosCorreos = (web: string) => ({
  confirmarCorreo: (para: string, token: string): Correo => ({
    para,
    asunto: 'Confirma tu correo en Escena',
    parrafos: [
      'Toca el botón para confirmar que este correo es tuyo. El enlace vence en 24 horas.',
      NO_FUISTE_TU,
    ],
    boton: { texto: 'Confirmar mi correo', url: `${web}/verificar#${token}` },
  }),

  yaTienesCuenta: (para: string): Correo => ({
    para,
    asunto: 'Ya tienes una cuenta en Escena',
    parrafos: [
      'Alguien intentó crear una cuenta con este correo, pero ya tienes una.',
      'Si fuiste tú, entra con tu contraseña. Si no la recuerdas, puedes crear una nueva desde la misma pantalla.',
      'Si no fuiste tú, no tienes que hacer nada.',
    ],
    boton: { texto: 'Entrar', url: `${web}/entrar` },
  }),

  restablecer: (para: string, token: string): Correo => ({
    para,
    asunto: 'Crea una contraseña nueva',
    parrafos: [
      'Toca el botón para crear una contraseña nueva. El enlace sirve una sola vez y vence en 1 hora.',
      NO_FUISTE_TU,
    ],
    boton: {
      texto: 'Crear contraseña nueva',
      url: `${web}/restablecer#${token}`,
    },
  }),

  contrasenaCambiada: (para: string): Correo => ({
    para,
    asunto: 'Cambiaste tu contraseña',
    parrafos: [
      'La contraseña de tu cuenta de Escena cambió y cerramos las demás sesiones.',
      'Si no fuiste tú, crea una contraseña nueva ahora mismo.',
    ],
    boton: { texto: 'No fui yo', url: `${web}/recuperar` },
  }),

  cambioCorreoPedido: (para: string): Correo => ({
    para,
    asunto: 'Pediste cambiar el correo de tu cuenta',
    parrafos: [
      'Enviamos un enlace al correo nuevo. El cambio se hace cuando lo abras; mientras tanto, sigues entrando con este.',
      'Si no fuiste tú, cambia tu contraseña: alguien la conoce.',
    ],
    boton: { texto: 'No fui yo', url: `${web}/recuperar` },
  }),

  cuentaEliminada: (para: string): Correo => ({
    para,
    asunto: 'Eliminamos tu cuenta de Escena',
    parrafos: [
      'Borramos tu cuenta y tus datos. Solo conservamos la prueba mínima de que nos diste tu autorización, sin tu nombre ni tu correo.',
      'Gracias por haber sido parte de Escena.',
    ],
  }),

  // --- Acudientes. El correo no lleva la edad ni el correo del menor: eso se ve al abrir el enlace.

  pedirAutorizacion: (
    para: string,
    nombre: string,
    usuario: string,
    token: string,
  ): Correo => ({
    para,
    asunto: 'Necesitamos tu permiso para una cuenta en Escena',
    parrafos: [
      `Hola, ${nombre}. Una persona menor de 18 años quiere usar Escena, una red social de música, con el usuario «${usuario}», y te puso como su acudiente.`,
      'Abre el enlace para ver los detalles y decidir. Vence en 7 días y sirve una sola vez.',
      'Si no la conoces, ignora este correo: sin tu permiso, la cuenta no se activa y se borra.',
    ],
    boton: {
      texto: 'Ver la solicitud',
      url: `${web}/autorizar#${token}`,
    },
  }),

  autorizacionConfirmada: (
    para: string,
    usuario: string,
    token: string,
  ): Correo => ({
    para,
    asunto: 'Autorizaste una cuenta en Escena',
    parrafos: [
      `La cuenta «${usuario}» ya está activa.`,
      'Guarda este correo: con el botón puedes revocar tu autorización cuando quieras.',
    ],
    boton: {
      texto: 'Revocar la autorización',
      url: `${web}/autorizar#${token}`,
    },
  }),

  autorizacionRetirada: (
    para: string,
    usuario: string,
    token: string,
    accion: 'negaste' | 'revocaste',
  ): Correo => ({
    para,
    asunto:
      accion === 'negaste'
        ? 'No autorizaste una cuenta en Escena'
        : 'Revocaste tu autorización en Escena',
    parrafos: [
      `La cuenta «${usuario}» quedó bloqueada y la borramos en 30 días.`,
      'Si fue un error, puedes autorizarla con este enlace durante los próximos 7 días.',
    ],
    boton: {
      texto: 'Autorizar la cuenta',
      url: `${web}/autorizar#${token}`,
    },
  }),

  menorAutorizado: (para: string): Correo => ({
    para,
    asunto: '¡Tu cuenta de Escena está activa!',
    parrafos: [
      'Tu acudiente autorizó tu cuenta. Ya puedes entrar.',
      'Si todavía no confirmaste tu correo, hazlo con el enlace que te enviamos antes.',
    ],
    boton: { texto: 'Entrar', url: `${web}/entrar` },
  }),

  // --- Verificación en dos pasos ---

  dosPasosActivado: (para: string): Correo => ({
    para,
    asunto: 'Activaste la verificación en dos pasos',
    parrafos: [
      'Desde ahora, para entrar a tu cuenta de Escena hacen falta tu contraseña y un código de tu app.',
      'Guarda los códigos de respaldo en un lugar seguro: sirven si pierdes el teléfono.',
      'Si no fuiste tú, cambia tu contraseña ahora mismo.',
    ],
    boton: { texto: 'No fui yo', url: `${web}/recuperar` },
  }),

  codigosCambiados: (para: string): Correo => ({
    para,
    asunto: 'Creaste códigos de respaldo nuevos',
    parrafos: [
      'Los códigos de respaldo anteriores ya no sirven.',
      'Si no fuiste tú, cambia tu contraseña ahora mismo.',
    ],
    boton: { texto: 'No fui yo', url: `${web}/recuperar` },
  }),

  // --- Moderación ---

  medidaTomada: (
    para: string,
    m: {
      asunto: string;
      que: string;
      motivo: string;
      explicacion: string;
      responder: string;
      token: string;
    },
  ): Correo => ({
    para,
    asunto: m.asunto,
    parrafos: [
      m.que,
      `Motivo: ${m.motivo}.`,
      m.explicacion,
      `${m.responder} Tienes 15 días y puedes escribirnos una vez.`,
    ],
    boton: { texto: 'Ver y responder', url: `${web}/apelar#${m.token}` },
  }),

  apelacionResuelta: (
    para: string,
    r: { acepta: boolean; sobre: string; respuesta: string },
  ): Correo => ({
    para,
    asunto: r.acepta
      ? 'Aceptamos tu apelación'
      : 'Revisamos tu apelación y la decisión se mantiene',
    parrafos: [
      r.acepta
        ? `Levantamos la medida sobre ${r.sobre}. Gracias por explicarnos.`
        : `Volvimos a revisar la medida sobre ${r.sobre} y se mantiene.`,
      r.respuesta,
    ],
  }),

  suspensionTerminada: (para: string): Correo => ({
    para,
    asunto: 'Tu cuenta de Escena está activa otra vez',
    parrafos: [
      'Terminó el tiempo de la suspensión. Ya puedes usar tu cuenta, y lo que habías publicado vuelve a verse.',
    ],
    boton: { texto: 'Entrar', url: `${web}/entrar` },
  }),

  /** Sin detalles: el correo no es un lugar seguro para esto. */
  casoUrgente: (para: string, numero: number): Correo => ({
    para,
    asunto: `Caso urgente #${numero} en moderación`,
    parrafos: [
      'Hay un reporte que necesita revisión de administración hoy mismo.',
      'El contenido ya quedó oculto mientras lo revisas.',
    ],
    boton: { texto: 'Abrir el panel', url: `${web}/moderacion/casos` },
  }),

  nombradoModerador: (para: string): Correo => ({
    para,
    asunto: 'Ahora eres parte del equipo de moderación de Escena',
    parrafos: [
      'Entra otra vez a tu cuenta y activa la verificación en dos pasos. Sin ella, el panel no se abre.',
      'Si no esperabas este correo, escríbenos.',
    ],
    boton: { texto: 'Entrar', url: `${web}/entrar?volver=/moderacion` },
  }),

  creadorRechazado: (para: string, explicacion: string): Correo => ({
    para,
    asunto: 'Tu perfil de creador necesita cambios',
    parrafos: [
      'Revisamos tu perfil y todavía no lo podemos publicar.',
      explicacion,
      'Cuando lo corrijas, pide otra revisión desde tu estudio. Tu música sigue guardada en borrador.',
    ],
    boton: { texto: 'Ir a Escena Estudio', url: `${web}/estudio` },
  }),

  // --- Creadores ---

  creadorVerificado: (para: string): Correo => ({
    para,
    asunto: 'Tu perfil de creador ya es público',
    parrafos: [
      'Revisamos tu perfil y ya está publicado en Escena.',
      'Entra a tu estudio para publicar la música que dejaste en borrador.',
    ],
    boton: { texto: 'Ir a Escena Estudio', url: `${web}/estudio` },
  }),

  solicitudFecha: (
    para: string,
    s: {
      de: string;
      correo: string;
      evento: string;
      cuando: string;
      lugar: string;
      mensaje: string;
    },
  ): Correo => ({
    para,
    asunto: 'Quieren contratarte para una fecha',
    parrafos: [
      `«${s.de}» te pidió una fecha desde tu perfil de Escena.`,
      `${s.evento} · ${s.cuando} · ${s.lugar}`,
      s.mensaje,
      `Si respondes este correo, le llega directo a ${s.correo}. Acuerden el pago y las condiciones por fuera: Escena no participa en el trato.`,
    ],
    boton: { texto: 'Ver mi agenda', url: `${web}/estudio/agenda` },
    responderA: s.correo,
  }),

  respuestaFecha: (
    para: string,
    s: { artista: string; cuando: string; lugar: string; acepta: boolean },
  ): Correo => ({
    para,
    asunto: s.acepta
      ? `${s.artista} aceptó tu solicitud`
      : `${s.artista} no puede en esa fecha`,
    parrafos: [
      s.acepta
        ? `${s.artista} aceptó hablar de la fecha del ${s.cuando} en ${s.lugar}. Queda por confirmar hasta que acuerden los detalles por correo.`
        : `${s.artista} no puede tocar el ${s.cuando} en ${s.lugar}.`,
    ],
  }),
});

export type TextosCorreos = ReturnType<typeof textosCorreos>;
