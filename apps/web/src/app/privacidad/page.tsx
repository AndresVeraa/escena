import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CORREO_CONTACTO } from '@/config/publico';

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description:
    'Qué datos guarda Escena, para qué, por cuánto tiempo y cómo pedir que los borremos.',
};

function Apartado({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h3">{titulo}</h2>
      {children}
    </section>
  );
}

function CorreoContacto() {
  return (
    <a
      href={`mailto:${CORREO_CONTACTO}`}
      className="font-semibold underline underline-offset-4"
    >
      {CORREO_CONTACTO}
    </a>
  );
}

export default function Privacidad() {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Barra superior de las pantallas internas: "Volver" a la izquierda y título al centro. */}
      <header className="vidrio sticky top-0 z-10 grid h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-borde bg-fondo/80 px-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 font-semibold justify-self-start"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Volver
        </Link>
        <span className="font-display font-semibold">Privacidad</span>
        <span />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10 md:px-8">
        <div className="flex flex-col gap-3">
          <h1 className="text-h1">Política de privacidad</h1>
          <p className="text-texto-secundario">
            Cuentas, creadores, moderación y lista de espera · Versión del 28 de
            diciembre de 2026
          </p>
          {/* Se quita cuando un abogado revise el texto (docs/decisiones.md). */}
          <p className="rounded-md border border-accion/70 bg-accion/10 p-4 text-accion">
            Borrador pendiente de revisión legal. No publicar sin esa revisión.
          </p>
        </div>

        <Apartado titulo="Si creas una cuenta">
          <p>Guardamos solo lo necesario para que funcione:</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>Tu nombre de usuario. No te pedimos tu nombre real.</li>
            <li>Tu correo electrónico.</li>
            <li>
              Tu contraseña, transformada en un código que no permite saber cuál
              es.
            </li>
            <li>
              Tu fecha de nacimiento, para saber si necesitas permiso de tu
              acudiente y proteger a los menores del contenido explícito. No la
              mostramos a nadie.
            </li>
            <li>Tus preferencias, como mostrar o no contenido explícito.</li>
            <li>
              De cada sesión que abres: la fecha, la dirección IP y el
              navegador, para proteger tu cuenta.
            </li>
            <li>
              La prueba de tu autorización: la fecha, la hora, la IP, el texto
              exacto que aceptaste y su versión.
            </li>
          </ul>
        </Apartado>

        <Apartado titulo="Lo que haces en Escena">
          <p>Con tu cuenta también guardamos:</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              Los artistas que sigues, las canciones que guardas y tus
              reacciones. Los demás solo ven cuántas personas siguen o
              reaccionan, no quiénes.
            </li>
            <li>
              Tus playlists. Son privadas hasta que las haces públicas; una
              pública la puede ver cualquiera, con tu nombre de usuario.
            </li>
            <li>
              Tus comentarios. Cualquiera puede leerlos, con tu nombre de
              usuario.
            </li>
            <li>
              Tus reportes, para revisarlos. A la persona reportada no le
              decimos quién lo hizo.
            </li>
            <li>Tus notificaciones y si ya las leíste.</li>
            <li>
              Si le pides una fecha a un artista o DJ: lo que escribes, tu
              nombre de usuario y tu correo. Le llegan a esa persona para que
              pueda responderte, y te lo decimos antes de enviar.
            </li>
          </ul>
          <p>
            A los artistas les mostramos cuántas veces escucharon su música,
            visitaron su perfil o tocaron sus enlaces. Solo guardamos la cuenta
            de cada día, no quién fue. Para no contar dos veces a la misma
            persona usamos un código temporal que no dice quién es.
          </p>
          <p>
            Tus búsquedas no las guardamos: las recientes quedan solo en tu
            equipo.
          </p>
        </Apartado>

        <Apartado titulo="Si creas un perfil de creador">
          <p>
            Es para artistas, productores, beatmakers y DJs de 18 años o más.
            Además de lo anterior, guardamos:
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              Tu perfil: nombre artístico, foto, ciudad, géneros, biografía y
              enlaces. Es público cuando quedas verificado.
            </li>
            <li>
              La música, las fotos y las notas de voz que subes. A las fotos les
              quitamos los datos ocultos, como el lugar donde se tomaron.
            </li>
            <li>
              Tu confirmación de que eres dueño de lo que publicas: la fecha, la
              hora, la IP y el texto exacto.
            </li>
            <li>
              Tu kit de prensa y tus beats, que solo ven otros creadores. Tu
              correo para contrataciones no lo mostramos.
            </li>
            <li>Tus fechas. Las que no has confirmado solo las ves tú.</li>
            <li>
              Tus mensajes con otros creadores. Los leen ustedes dos. Nosotros
              solo revisamos una conversación si uno de los dos la reporta: en
              ese momento guardamos una copia de los últimos mensajes para
              estudiar el caso.
            </li>
          </ul>
          <p>
            Si eliminas tu cuenta, se borran tu perfil, tu música y tus
            mensajes, también para la otra persona. La copia de lo que se haya
            reportado queda hasta 6 meses después de cerrar el caso.
          </p>
        </Apartado>

        <Apartado titulo="Si alguien reporta contenido">
          <p>
            Lo revisa una persona de nuestro equipo, no un programa. Guardamos:
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              El reporte y una copia de lo reportado, por si alguien lo borra
              antes de revisarlo.
            </li>
            <li>
              Lo que decidimos, el motivo y lo que nos respondas si apelas.
              Mientras tengas tu cuenta, puedes verlo en &quot;Descargar mis
              datos&quot;.
            </li>
            <li>
              Un registro de lo que hizo cada persona del equipo y cuándo,
              incluido cada vez que abre una foto o un audio reportado. No se
              puede cambiar ni borrar.
            </li>
          </ul>
          <p>
            Los reportes cerrados y sus copias se borran a los 6 meses, aunque
            hayas eliminado tu cuenta antes. La excepción es el contenido sexual
            con menores: conservamos la prueba para las autoridades.
          </p>
          <p>
            Las cuentas de quienes moderan usan verificación en dos pasos. Su
            clave y sus códigos se guardan cifrados.
          </p>
        </Apartado>

        <Apartado titulo="Si tienes entre 14 y 17 años">
          <p>
            Para tener una cuenta hay que haber cumplido 14 años. Si alguien
            menor lo intenta, no guardamos sus datos.
          </p>
          <p>
            De los 14 a los 17, tu mamá, tu papá o quien te cuida tiene que
            autorizar la cuenta. Te pedimos su nombre, su correo y su
            parentesco, y le enviamos un enlace que vence en 7 días. Al abrirlo
            ve tu nombre de usuario, tu correo y tu edad, para saber qué cuenta
            está autorizando.
          </p>
          <p>
            Puedes comentar con tu nombre de usuario, pero tus playlists son
            siempre privadas y no te mostramos contenido explícito.
          </p>
          <p>
            Guardamos su respuesta como prueba: la fecha, la hora, la IP, sus
            datos y el texto exacto que aceptó. Puede revocar su permiso en
            cualquier momento con el enlace que recibe al autorizar.
          </p>
          <p>
            Mientras la solicitud está pendiente, solo las personas que
            administran Escena pueden consultarla, para reenviar el enlace. Cada
            consulta queda anotada.
          </p>
          <p>
            Si no autoriza, si revoca su permiso o si no responde, la cuenta
            queda sin uso y borramos todos sus datos a los 30 días.
          </p>
        </Apartado>

        <Apartado titulo="Si te inscribes en la lista de espera">
          <p>
            La lista de espera es solo para personas de 18 años o más. Por eso
            te pedimos confirmarlo con una casilla. Guardamos:
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>Tu correo electrónico.</li>
            <li>La fecha, la hora y la dirección IP de tu inscripción.</li>
            <li>
              Tu confirmación de edad, el texto exacto de las casillas que
              marcaste y su versión.
            </li>
          </ul>
        </Apartado>

        <Apartado titulo="Para qué los usamos">
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>
              Para que puedas entrar y usar tu cuenta, y para enviarte los
              correos que necesita: confirmar tu correo, recuperar tu contraseña
              o pedir el permiso de tu acudiente.
            </li>
            <li>
              Si estás en la lista de espera, para avisarte cuando Escena abra
              al público.
            </li>
            <li>
              Como prueba de que nos diste tu autorización, como lo pide la Ley
              1581 de 2012.
            </li>
            <li>
              La IP, también para evitar abusos, por ejemplo, limitando los
              envíos repetidos.
            </li>
          </ul>
          <p>
            No vendemos tus datos, no los usamos para mostrarte anuncios y no
            los compartimos con otras empresas para su propio uso.
          </p>
        </Apartado>

        <Apartado titulo="Cookies">
          <p>
            Usamos una sola cookie, y solo si entras a tu cuenta: la que
            recuerda tu sesión. Dura 14 días desde la última vez que la usas, o
            hasta que cierres la sesión. El tema del reproductor, la calidad de
            audio, tus búsquedas recientes y lo que querías hacer antes de
            entrar (por ejemplo, seguir a un artista) se guardan en tu equipo y
            no nos llegan.
          </p>
        </Apartado>

        <Apartado titulo="Dónde se guardan">
          <p>
            Tus datos se guardan en servicios de alojamiento en la nube que
            contratamos para que Escena funcione. Algunos de esos servidores
            pueden estar fuera de Colombia. Esos proveedores solo guardan los
            datos por nosotros; no pueden usarlos para otra cosa.
          </p>
        </Apartado>

        <Apartado titulo="Cuánto tiempo">
          <p>
            Los datos de tu cuenta, mientras la tengas. Si la eliminas, los
            borramos en ese momento. Además de lo reportado, solo queda una
            prueba mínima de tu autorización: qué autorizaste, la fecha, la
            versión del texto y un código creado a partir de tu correo, que no
            permite leerlo.
          </p>
          <p>
            Tu correo de la lista de espera, hasta que abramos o hasta que nos
            pidas borrarlo, lo que ocurra primero.
          </p>
        </Apartado>

        <Apartado titulo="Tus derechos">
          <p>Según la Ley 1581 de 2012, puedes:</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>Saber qué datos tuyos tenemos.</li>
            <li>Corregirlos o actualizarlos.</li>
            <li>Pedir una copia de la autorización que nos diste.</li>
            <li>Retirar tu autorización y pedir que borremos tus datos.</li>
            <li>
              Presentar una queja ante la Superintendencia de Industria y
              Comercio.
            </li>
          </ul>
        </Apartado>

        <Apartado titulo="Cómo ejercerlos">
          <p>
            Si tienes cuenta, en Ajustes puedes corregir tus datos, descargarlos
            y eliminar tu cuenta sin pedirle permiso a nadie.
          </p>
          <p>
            Para lo demás, o para salir de la lista de espera, escríbenos a{' '}
            <CorreoContacto /> desde el correo que registraste y dinos qué
            necesitas. Si eres acudiente, escríbenos desde el correo en el que
            recibiste el enlace. Respondemos las consultas en un máximo de 10
            días hábiles y los reclamos en un máximo de 15 días hábiles.
          </p>
        </Apartado>

        <Apartado titulo="Contacto">
          <p>
            Para cualquier pregunta sobre tus datos: <CorreoContacto />.
          </p>
        </Apartado>
      </main>
    </div>
  );
}
