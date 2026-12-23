'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  solicitudAcudienteSchema,
  TEXTOS_CONSENTIMIENTO_ACUDIENTE,
  VERSION_CONSENTIMIENTO_ACUDIENTE,
  type SolicitudAcudiente,
} from '@escena/tipos';
import {
  Boton,
  Casilla,
  IconoCheck,
  IconoEscudo,
  Tarjeta,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useCodigoDelEnlace } from '@/lib/cuenta';
import { Aviso, AvisoBandeja, Titulo, useFormulario } from './partes';

// Textos EXACTOS que guarda el servidor como prueba (misma versión).
const TEXTOS =
  TEXTOS_CONSENTIMIENTO_ACUDIENTE[VERSION_CONSENTIMIENTO_ACUDIENTE];

const PROTECCIONES = [
  {
    titulo: 'Sin contenido explícito (+18)',
    detalle: 'El artista marca lo que es explícito y no se le muestra.',
  },
  {
    titulo: 'Perfil privado por defecto',
    detalle: 'Se identifica con un nombre de usuario, no con su nombre real.',
  },
  {
    titulo: 'Sin mensajes privados con artistas',
    detalle: 'Nadie puede escribirle en privado desde Escena.',
  },
  {
    titulo: 'Tratamos sus datos según la Ley 1581 de 2012',
    detalle:
      'Usamos estadísticas de uso para mejorar la app. No vendemos datos ni mostramos anuncios.',
  },
];

type Final = 'autorizada' | 'negada' | 'revocada';

const FINALES: Record<Final, { titulo: string; detalle: string }> = {
  autorizada: {
    titulo: 'Autorizaste la cuenta',
    detalle:
      'Ya está activa. Te enviamos un correo con un enlace para revocar tu autorización cuando quieras: guárdalo.',
  },
  negada: {
    titulo: 'No autorizaste la cuenta',
    detalle:
      'Quedó bloqueada y la borramos en 30 días. Si fue un error, te enviamos un enlace para cambiar tu decisión; sirve durante 7 días.',
  },
  revocada: {
    titulo: 'Revocaste tu autorización',
    detalle:
      'Cerramos sus sesiones. La cuenta quedó bloqueada y la borramos en 30 días. Si fue un error, te enviamos un enlace para volver a autorizarla; sirve durante 7 días.',
  },
};

/** /autorizar: lo que ve el acudiente al abrir su enlace. No necesita cuenta. */
export function AutorizacionAcudiente() {
  const codigo = useCodigoDelEnlace();
  const [solicitud, setSolicitud] = useState<SolicitudAcudiente | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [certifica, setCertifica] = useState(false); // Empieza SIN marcar.
  const [final, setFinal] = useState<Final | null>(null);
  const f = useFormulario();

  useEffect(() => {
    if (!codigo) return;
    let vigente = true;
    void llamarApi('POST', '/acudiente/consultar', {
      cuerpo: { token: codigo },
      esquema: solicitudAcudienteSchema,
    }).then((r) => {
      if (!vigente) return;
      if (r.ok) setSolicitud(r.datos);
      else setErrorCarga(r.mensaje);
    });
    return () => {
      vigente = false;
    };
  }, [codigo]);

  async function decidir(ruta: string, cuerpo: object, resultado: Final) {
    const r = await f.enviar(() =>
      llamarApi('POST', ruta, { cuerpo: { token: codigo, ...cuerpo } }),
    );
    if (r?.ok) setFinal(resultado);
  }

  if (final) {
    return (
      <>
        <Titulo enfocar detalle={<p>{FINALES[final].detalle}</p>}>
          {FINALES[final].titulo}
        </Titulo>
        <AvisoBandeja />
      </>
    );
  }
  if (errorCarga || codigo === '') {
    return (
      <Titulo
        enfocar
        detalle={
          <p>
            {errorCarga ?? 'A este enlace le falta una parte.'} Si todavía
            quieres autorizar la cuenta, pide que te envíen un enlace nuevo
            desde Escena.
          </p>
        }
      >
        No pudimos abrir la solicitud
      </Titulo>
    );
  }
  if (!solicitud) {
    return (
      <p role="status" className="pt-12 text-center">
        Abriendo la solicitud…
      </p>
    );
  }

  const { menor, nombreAcudiente, accion } = solicitud;
  const cuenta = (
    <Tarjeta>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-texto-secundario">Usuario</dt>
        <dd className="font-semibold break-words">{menor.nombreUsuario}</dd>
        <dt className="text-texto-secundario">Correo</dt>
        <dd className="min-w-0 font-semibold wrap-anywhere">{menor.correo}</dd>
        <dt className="text-texto-secundario">Edad</dt>
        <dd className="font-semibold">{menor.edad} años</dd>
      </dl>
    </Tarjeta>
  );

  if (accion === 'revocar') {
    return (
      <>
        <Titulo
          detalle={
            <p>
              Hola, {nombreAcudiente}. Autorizaste esta cuenta y puedes retirar
              tu permiso cuando quieras.
            </p>
          }
        >
          Revocar la autorización
        </Titulo>
        {cuenta}
        <p>
          Si la revocas, cerramos sus sesiones, bloqueamos la cuenta y la
          borramos en 30 días.
        </p>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton
          ancho="completo"
          aria-disabled={f.enviando}
          aria-busy={f.enviando}
          onClick={() => decidir('/acudiente/revocar', {}, 'revocada')}
        >
          Revocar la autorización
        </Boton>
        <p className="text-center text-texto-secundario">
          Si no quieres cambiar nada, cierra esta página.
        </p>
      </>
    );
  }

  return (
    <>
      <IconoEscudo className="mx-auto size-14 text-accion" />
      <Titulo
        detalle={
          <p>
            Hola, {nombreAcudiente}. Una persona de {menor.edad} años quiere
            usar Escena, una red social de música, y te puso como su acudiente.
          </p>
        }
      >
        Autorización de cuenta para menor de edad
      </Titulo>
      {cuenta}
      <Tarjeta className="flex flex-col gap-4">
        <h2 className="text-h3">
          Escena aplica estas protecciones para menores de 14 a 17 años
        </h2>
        <ul className="flex flex-col gap-4">
          {PROTECCIONES.map((p) => (
            <li key={p.titulo} className="flex gap-3">
              <IconoCheck className="mt-0.5 size-5 shrink-0 text-accion" />
              <span>
                <strong className="font-semibold">{p.titulo}</strong>
                <span className="block text-texto-secundario">{p.detalle}</span>
              </span>
            </li>
          ))}
        </ul>
        <Link
          href="/privacidad"
          target="_blank"
          className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4"
        >
          Leer la política de privacidad
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </Link>
      </Tarjeta>
      <Casilla
        checked={certifica}
        onChange={(e) => setCertifica(e.target.checked)}
      >
        {TEXTOS.certificacion}
      </Casilla>
      <p id="texto-autorizacion">{TEXTOS.autorizacion}</p>
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      <div className="flex flex-col gap-3">
        <Boton
          ancho="completo"
          aria-disabled={!certifica || f.enviando}
          aria-busy={f.enviando}
          aria-describedby="texto-autorizacion falta-certificar"
          onClick={() =>
            decidir(
              '/acudiente/responder',
              {
                decision: 'autorizar',
                certifica: true,
                versionConsentimiento: VERSION_CONSENTIMIENTO_ACUDIENTE,
              },
              'autorizada',
            )
          }
        >
          Autorizo
        </Boton>
        <p
          id="falta-certificar"
          className="text-center text-texto-secundario empty:hidden"
        >
          {certifica ? '' : 'Para autorizar, marca la casilla.'}
        </p>
        <Boton
          variante="secundario"
          ancho="completo"
          aria-disabled={f.enviando}
          onClick={() =>
            decidir('/acudiente/responder', { decision: 'negar' }, 'negada')
          }
        >
          No autorizo
        </Boton>
      </div>
    </>
  );
}
