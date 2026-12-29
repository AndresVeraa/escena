'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import type { PanelModeracion } from '@escena/tipos';
import { useContarPagina } from '@/componentes/navegacion/Marco';
import {
  IconoAlerta,
  IconoAudifonos,
  IconoBandera,
  IconoCandado,
  IconoCasa,
  IconoCheck,
  IconoEscudo,
  IconoLista,
  IconoMensaje,
  IconoPersona,
  IconoSalir,
  Logo,
  unirClases,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

type Contadores = Pick<
  PanelModeracion,
  'casos' | 'apelaciones' | 'porVerificar' | 'menores' | 'fallas'
>;
const SECCIONES: {
  href: string;
  texto: string;
  Icono: typeof IconoEscudo;
  cuenta?: keyof Contadores;
  soloAdministracion?: boolean;
}[] = [
  { href: '/moderacion', texto: 'Panel general', Icono: IconoCasa },
  {
    href: '/moderacion/casos',
    texto: 'Reportes',
    Icono: IconoBandera,
    cuenta: 'casos',
  },
  {
    href: '/moderacion/apelaciones',
    texto: 'Apelaciones',
    Icono: IconoMensaje,
    cuenta: 'apelaciones',
  },
  {
    href: '/moderacion/creadores',
    texto: 'Verificar creadores',
    Icono: IconoCheck,
    cuenta: 'porVerificar',
  },
  {
    href: '/moderacion/fallas',
    texto: 'Fallas',
    Icono: IconoAlerta,
    cuenta: 'fallas',
  },
  {
    href: '/moderacion/menores',
    texto: 'Solicitudes de menores',
    Icono: IconoEscudo,
    cuenta: 'menores',
    soloAdministracion: true,
  },
  {
    href: '/moderacion/equipo',
    texto: 'Equipo',
    Icono: IconoPersona,
    soloAdministracion: true,
  },
  {
    href: '/moderacion/registro',
    texto: 'Registro de acciones',
    Icono: IconoLista,
  },
];

const enSeccion = (ruta: string, href: string) =>
  href === '/moderacion' ? ruta === href : ruta.startsWith(href);

function Cuenta({ n }: { n: number | null | undefined }) {
  if (!n) return null;
  return (
    <span className="ml-auto rounded-full bg-accion px-2 py-0.5 text-leyenda font-bold text-sobre-accion">
      {n > 99 ? '99+' : n}
      <span className="sr-only"> por atender</span>
    </span>
  );
}

/** Navegación del panel: menú lateral en computador, pestañas que se deslizan en lo demás. */
export function MarcoModeracion({
  rol,
  contadores,
  children,
}: {
  rol: PanelModeracion['rol'];
  contadores: Contadores;
  children: ReactNode;
}) {
  const ruta = usePathname();
  const router = useRouter();
  const { avisar } = useSesion();
  useContarPagina();
  const visibles = SECCIONES.filter(
    (s) => !s.soloAdministracion || rol === 'administrador',
  );

  async function salir() {
    const r = await llamarApi('POST', '/cuentas/salir');
    if (!r.ok && r.estado !== 401) return avisar(r.mensaje);
    router.replace('/entrar');
    router.refresh();
  }

  const lateral = (activa: boolean) =>
    unirClases(
      'flex min-h-12 w-full items-center gap-4 rounded-md px-3 text-left font-semibold transition-colors duration-200 hover:bg-texto/6',
      activa ? 'bg-superficie text-texto' : 'text-texto-secundario',
    );
  const marca = (
    <Link
      href="/moderacion"
      aria-label="Moderación de Escena, ir al panel"
      className="inline-flex min-h-11 flex-wrap items-center gap-2 rounded-md"
    >
      <Logo tamano="sm" />
      <span className="rounded-full border border-borde bg-superficie px-2.5 py-0.5 text-leyenda font-semibold">
        {rol === 'administrador' ? 'Administración' : 'Moderación'}
      </span>
    </Link>
  );
  const finales = (
    <>
      <Link
        href="/moderacion/dos-pasos"
        className={lateral(ruta === '/moderacion/dos-pasos')}
      >
        <IconoCandado className="size-6 shrink-0" />
        Mi seguridad
      </Link>
      <Link href="/" className={lateral(false)}>
        <IconoAudifonos className="size-6 shrink-0" />
        Ir a escuchar
      </Link>
      <button
        type="button"
        onClick={() => void salir()}
        className={lateral(false)}
      >
        <IconoSalir className="size-6 shrink-0" />
        Cerrar sesión
      </button>
    </>
  );

  return (
    <>
      <a
        href="#contenido"
        className="sr-only rounded-md bg-texto px-4 py-3 font-semibold text-fondo focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Saltar al contenido
      </a>
      <nav
        aria-label="Moderación"
        className="fixed top-(--alto-prueba) bottom-0 left-0 z-20 hidden w-64 flex-col gap-1 overflow-x-hidden overflow-y-auto bg-campo px-3 pt-5 pb-24 [scrollbar-width:thin] xl:flex"
      >
        <div className="mb-3 px-3">{marca}</div>
        {visibles.map(({ href, texto, Icono, cuenta }) => (
          <Link
            key={href}
            href={href}
            aria-current={enSeccion(ruta, href) ? 'page' : undefined}
            className={lateral(enSeccion(ruta, href))}
          >
            <Icono className="size-6 shrink-0" />
            {texto}
            {cuenta && <Cuenta n={contadores[cuenta]} />}
          </Link>
        ))}
        <div className="mt-auto flex flex-col gap-1 pt-4">{finales}</div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col pb-[72px] xl:pl-64">
        <header className="vidrio sticky top-0 z-20 bg-fondo/85 xl:hidden">
          <div className="mx-auto flex h-16 max-w-6xl items-center px-4 md:px-6">
            {marca}
          </div>
          <nav
            aria-label="Moderación"
            className="carrusel mx-auto flex max-w-6xl gap-5 overflow-x-auto px-4 md:px-6"
          >
            {visibles.map(({ href, texto, cuenta }) => (
              <Link
                key={href}
                href={href}
                aria-current={enSeccion(ruta, href) ? 'page' : undefined}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 border-transparent font-semibold whitespace-nowrap text-texto-secundario aria-[current=page]:border-accion aria-[current=page]:text-texto"
              >
                {texto}
                {cuenta && <Cuenta n={contadores[cuenta]} />}
              </Link>
            ))}
          </nav>
        </header>
        {children}
        <div className="mx-auto w-full max-w-6xl px-2 pb-8 md:px-4 xl:hidden">
          {finales}
        </div>
      </div>
    </>
  );
}
