'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { nuevaFallaSchema } from '@escena/tipos';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { AreaTexto, Boton, Dialogo } from '@/componentes/ui';
import { CORREO_CONTACTO } from '@/config/publico';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

const CLASE =
  'inline-flex min-h-11 items-center font-semibold text-texto underline underline-offset-4';

/**
 * "Versión de prueba", arriba de todo mientras Escena no abra al público. No sale en
 * "Muy pronto", que es lo que ve quien no está invitado.
 */
export function BarraPrueba() {
  const ruta = usePathname();
  const { cuenta } = useSesion();
  const [abierto, setAbierto] = useState(false);
  if (ruta === '/muy-pronto' || (ruta === '/' && !cuenta)) return null;

  return (
    <aside
      data-prueba
      aria-label="Versión de prueba"
      className="relative z-30 flex h-11 shrink-0 items-center justify-center gap-3 border-b border-borde bg-campo px-4 xl:sticky xl:top-0"
    >
      <p>Versión de prueba</p>
      {cuenta ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setAbierto(true)}
          className={CLASE}
        >
          Contar una falla
        </button>
      ) : (
        <a
          href={`mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent('Una falla en Escena')}`}
          className={CLASE}
        >
          Contar una falla
        </a>
      )}
      {abierto && <ContarFalla alCerrar={() => setAbierto(false)} />}
    </aside>
  );
}

function ContarFalla({ alCerrar }: { alCerrar: () => void }) {
  const { avisar } = useSesion();
  const f = useFormulario();
  const [texto, setTexto] = useState('');

  async function enviar() {
    const { datos, errores } = validar(nuevaFallaSchema, {
      texto,
      // Solo la ruta: lo que va después de "?" o "#" puede traer datos privados.
      pagina: window.location.pathname.slice(0, 200),
      pantalla: `${window.innerWidth}×${window.innerHeight}`,
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/fallas', { cuerpo: datos }),
    );
    if (!r?.ok) return;
    alCerrar();
    avisar('Gracias. Ya nos llegó.');
  }

  return (
    <Dialogo titulo="Contar una falla" alCerrar={alCerrar}>
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(enviar)}
        className="flex flex-col gap-5"
      >
        <AreaTexto
          etiqueta="¿Qué pasó?"
          ayuda="Qué querías hacer y qué viste. No escribas contraseñas."
          rows={5}
          maxLength={1000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          error={f.errores.texto}
        />
        <p className="text-texto-secundario">
          También enviamos tu nombre de usuario, en qué página estás, tu
          navegador y el tamaño de tu pantalla.
        </p>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton type="submit" ancho="completo" aria-disabled={f.enviando}>
          {f.enviando ? 'Enviando…' : 'Enviar'}
        </Boton>
      </form>
    </Dialogo>
  );
}
