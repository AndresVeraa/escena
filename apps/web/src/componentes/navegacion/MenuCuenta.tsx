'use client';

import { useRouter } from 'next/navigation';
import { NOMBRES_ROL_CREADOR } from '@escena/tipos';
import {
  Avatar,
  Dialogo,
  IconoAjustes,
  IconoAudifonos,
  IconoColeccion,
  IconoMusica,
  IconoPersona,
  IconoSalir,
  OpcionMenu,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

/** Los dos espacios: el lector de pantalla y un mensaje corto dicen a cuál se llegó. */
export const LLEGADA = {
  estudio: 'Estás en Escena Estudio',
  escuchar: 'Estás escuchando',
} as const;

/**
 * Menú de quien crea música: quién es, el cambio entre el estudio y escuchar, y su cuenta.
 * Hoja en celular, diálogo en computador.
 */
export function MenuCuenta({
  espacio,
  alCerrar,
}: {
  espacio: keyof typeof LLEGADA;
  alCerrar: () => void;
}) {
  const router = useRouter();
  const { cuenta, estudio, avisar } = useSesion();
  if (!cuenta || !estudio) return null;

  async function salir() {
    const r = await llamarApi('POST', '/cuentas/salir');
    if (!r.ok && r.estado !== 401) return avisar(r.mensaje);
    alCerrar();
    router.replace('/entrar');
    router.refresh();
  }

  return (
    <Dialogo titulo="Tu cuenta" alCerrar={alCerrar}>
      <div className="mb-4 flex items-center gap-3">
        <Avatar
          nombre={estudio.nombre}
          colores={estudio.colores}
          fotoUrl={estudio.fotoUrl}
        />
        <p className="min-w-0">
          <span className="block truncate font-semibold">{estudio.nombre}</span>
          <span className="block text-texto-secundario">
            {estudio.roles.map((r) => NOMBRES_ROL_CREADOR[r]).join(' · ')}
          </span>
        </p>
      </div>
      <ul>
        <li>
          {espacio === 'estudio' ? (
            <CambioDeEspacio a="escuchar" alCerrar={alCerrar} />
          ) : (
            <CambioDeEspacio a="estudio" alCerrar={alCerrar} />
          )}
        </li>
        {espacio === 'estudio' ? (
          <OpcionMenu
            icono={<IconoPersona />}
            href={`/${estudio.slug}`}
            onClick={alCerrar}
          >
            Ver mi perfil público
          </OpcionMenu>
        ) : (
          <OpcionMenu
            icono={<IconoColeccion />}
            href="/coleccion"
            onClick={alCerrar}
          >
            Mi colección
          </OpcionMenu>
        )}
        <OpcionMenu icono={<IconoAjustes />} href="/ajustes" onClick={alCerrar}>
          Ajustes de cuenta
        </OpcionMenu>
        <OpcionMenu icono={<IconoSalir />} onClick={() => void salir()}>
          Cerrar sesión
        </OpcionMenu>
      </ul>
    </Dialogo>
  );
}

/** "Ir a escuchar" o "Volver al estudio", con el mismo nombre en todas partes. */
export function CambioDeEspacio({
  a,
  alCerrar,
}: {
  a: keyof typeof LLEGADA;
  alCerrar?: () => void;
}) {
  const router = useRouter();
  const { avisar } = useSesion();
  return (
    <button
      type="button"
      onClick={() => {
        alCerrar?.();
        router.push(a === 'estudio' ? '/estudio' : '/');
        avisar(LLEGADA[a]);
      }}
      className="flex min-h-12 w-full items-center gap-4 rounded-md border border-accion/70 bg-accion/10 px-3 text-left font-semibold text-accion transition-colors duration-200 hover:bg-accion/20"
    >
      {a === 'estudio' ? (
        <IconoMusica className="size-6 shrink-0" />
      ) : (
        <IconoAudifonos className="size-6 shrink-0" />
      )}
      {a === 'estudio' ? 'Volver al estudio' : 'Ir a escuchar'}
    </button>
  );
}
