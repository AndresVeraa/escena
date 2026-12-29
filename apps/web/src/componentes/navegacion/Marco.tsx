'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  IconoAjustes,
  IconoAtras,
  IconoBrujula,
  IconoBuscar,
  IconoCampana,
  IconoCasa,
  IconoColeccion,
  IconoEscudo,
  IconoPersona,
  Logo,
  unirClases,
  Avatar,
  CLASE_BOTON_ICONO,
} from '@/componentes/ui';
import { useSesion } from '@/lib/sesion';
import { CambioDeEspacio, MenuCuenta } from './MenuCuenta';

const SECCIONES = [
  { href: '/', texto: 'Inicio', Icono: IconoCasa },
  { href: '/explorar', texto: 'Explorar', Icono: IconoBrujula },
  { href: '/coleccion', texto: 'Mi colección', Icono: IconoColeccion },
] as const;

/** Páginas de Escena que se han visto en esta visita: decide si "Volver" retrocede. */
let paginasVistas = 0;

/** Cada marco de navegación avisa cuando se llega a una página. */
export function useContarPagina() {
  const ruta = usePathname();
  useEffect(() => {
    paginasVistas += 1;
  }, [ruta]);
}

/** ¿Este enlace es la sección donde está la persona? */
function enSeccion(ruta: string, href: string): boolean {
  if (href === '/') return ruta === '/';
  if (href === '/explorar')
    return ruta.startsWith('/explorar') || ruta.startsWith('/buscar');
  if (href === '/coleccion')
    return ruta.startsWith('/coleccion') || ruta.startsWith('/playlists');
  return ruta.startsWith(href);
}

const Punto = () => (
  <span
    aria-hidden="true"
    className="absolute top-2 right-2 size-2.5 rounded-full bg-reaccion"
  />
);

const textoAvisos = (n: number) =>
  n > 0 ? `Notificaciones, ${n} sin leer` : 'Notificaciones';

/**
 * Navegación de Escena para oyentes: barra inferior en celular y tableta, menú lateral en
 * computador (1280 px o más). Sin sesión, solo Inicio, Explorar y Entrar.
 */
export function Marco({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { cuenta, conSesion, sinLeer, estudio } = useSesion();
  useContarPagina();

  const secciones = SECCIONES.filter((s) => cuenta || s.href !== '/coleccion');
  const entrar = { href: '/entrar', texto: 'Entrar', Icono: IconoPersona };
  const inferiores = conSesion ? secciones : [...secciones, entrar];

  const enlaceLateral = (activa: boolean) =>
    unirClases(
      'relative flex min-h-12 items-center gap-4 rounded-md px-3 font-semibold transition-colors duration-200 hover:bg-texto/6',
      activa ? 'bg-superficie text-texto' : 'text-texto-secundario',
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
        aria-label="Principal"
        className="fixed top-(--alto-prueba) bottom-0 left-0 z-20 hidden w-60 flex-col gap-2 overflow-x-hidden overflow-y-auto bg-campo px-3 pt-5 pb-24 [scrollbar-width:thin] xl:flex"
      >
        <Link
          href="/"
          aria-label="Escena, ir al inicio"
          className="mb-4 inline-flex min-h-11 items-center rounded-md px-3"
        >
          <Logo tamano="sm" />
        </Link>
        {secciones.map(({ href, texto, Icono }) => {
          const activa = enSeccion(ruta, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={activa ? 'page' : undefined}
              className={enlaceLateral(activa)}
            >
              <Icono relleno={activa} className="size-6 shrink-0" />
              {texto}
            </Link>
          );
        })}
        <div className="mt-auto flex flex-col gap-2">
          {estudio && <CambioDeEspacio a="estudio" />}
          {cuenta?.equipo && (
            <Link href="/moderacion" className={enlaceLateral(false)}>
              <IconoEscudo className="size-6 shrink-0" />
              Moderación
            </Link>
          )}
          {cuenta && (
            <Link
              href="/notificaciones"
              aria-current={ruta === '/notificaciones' ? 'page' : undefined}
              className={enlaceLateral(ruta === '/notificaciones')}
            >
              <IconoCampana
                relleno={ruta === '/notificaciones'}
                className="size-6 shrink-0"
              />
              Notificaciones
              {sinLeer > 0 && (
                <span className="ml-auto rounded-full bg-reaccion px-2 py-0.5 text-leyenda font-bold text-fondo">
                  {sinLeer > 99 ? '99+' : sinLeer}
                  <span className="sr-only"> sin leer</span>
                </span>
              )}
            </Link>
          )}
          <Link
            href={conSesion ? '/ajustes' : '/entrar'}
            className={enlaceLateral(false)}
          >
            {conSesion ? (
              <IconoAjustes className="size-6 shrink-0" />
            ) : (
              <IconoPersona className="size-6 shrink-0" />
            )}
            {conSesion ? 'Ajustes' : 'Entrar'}
          </Link>
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col pb-[calc(var(--alto-nav)+72px)] xl:pl-60">
        {children}
      </div>

      <nav
        aria-label="Secciones"
        className="barra-inferior vidrio fixed inset-x-0 bottom-0 z-30 bg-fondo/85 pb-[env(safe-area-inset-bottom)] xl:hidden"
      >
        <ul className="mx-auto flex h-16 max-w-lg">
          {inferiores.map(({ href, texto, Icono }) => {
            const activa = enSeccion(ruta, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={activa ? 'page' : undefined}
                  className={unirClases(
                    'flex h-full flex-col items-center justify-center gap-1 text-leyenda font-semibold',
                    activa ? 'text-texto' : 'text-texto-secundario',
                  )}
                >
                  <Icono
                    {...(Icono === IconoPersona ? {} : { relleno: activa })}
                    className="size-6 shrink-0"
                  />
                  {texto}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** Buscar, campana y perfil: arriba a la derecha en celular y tableta. */
export function AccionesBarra({ className }: { className?: string }) {
  const { cuenta, conSesion, sinLeer, estudio } = useSesion();
  const [menu, setMenu] = useState(false);
  return (
    <div
      className={unirClases('flex shrink-0 items-center xl:hidden', className)}
    >
      <Link href="/buscar" aria-label="Buscar" className={CLASE_BOTON_ICONO}>
        <IconoBuscar className="size-6 shrink-0" />
      </Link>
      {cuenta && (
        <Link
          href="/notificaciones"
          aria-label={textoAvisos(sinLeer)}
          className={`relative ${CLASE_BOTON_ICONO}`}
        >
          <IconoCampana className="size-6 shrink-0" />
          {sinLeer > 0 && <Punto />}
        </Link>
      )}
      {cuenta && estudio && (
        <button
          type="button"
          aria-label="Tu cuenta y tu estudio"
          aria-haspopup="dialog"
          onClick={() => setMenu(true)}
          className={CLASE_BOTON_ICONO}
        >
          <Avatar
            nombre={estudio.nombre}
            colores={estudio.colores}
            fotoUrl={estudio.fotoUrl}
            tamano="sm"
            className="scale-85"
          />
        </button>
      )}
      {menu && (
        <MenuCuenta espacio="escuchar" alCerrar={() => setMenu(false)} />
      )}
      {conSesion && !estudio && (
        <Link
          href="/ajustes"
          aria-label="Mi cuenta y ajustes"
          className={CLASE_BOTON_ICONO}
        >
          {cuenta ? (
            <Avatar
              nombre={cuenta.nombreUsuario}
              tamano="sm"
              className="scale-85"
            />
          ) : (
            <IconoPersona className="size-6 shrink-0" />
          )}
        </Link>
      )}
    </div>
  );
}

/** Retrocede si la persona venía de otra página de Escena; si llegó por un enlace, va a `href`. */
export function Volver({ href }: { href: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (paginasVistas > 1 && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          router.back();
        }
      }}
      className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-md pr-2 font-semibold"
    >
      <IconoAtras />
      Volver
    </Link>
  );
}

/**
 * Barra superior de las páginas. Las principales llevan el logo; las internas, "Volver" a
 * la izquierda, el título al centro y su acción a la derecha.
 */
export function BarraSuperior({
  volver,
  titulo,
  accion,
}: {
  volver?: string;
  titulo?: string;
  accion?: ReactNode;
}) {
  return (
    <header
      className={unirClases(
        'vidrio sticky top-(--alto-prueba) z-20 bg-fondo/75',
        !volver && 'xl:hidden',
      )}
    >
      {volver ? (
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 md:px-6">
          <Volver href={volver} />
          <p className="truncate font-semibold">{titulo}</p>
          <div className="flex justify-end">{accion}</div>
        </div>
      ) : (
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <Link
            href="/"
            aria-label="Escena, ir al inicio"
            className="inline-flex min-h-11 items-center rounded-md"
          >
            <Logo tamano="sm" />
          </Link>
          <AccionesBarra />
        </div>
      )}
    </header>
  );
}
