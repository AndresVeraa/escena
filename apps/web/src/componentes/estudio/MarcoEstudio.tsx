'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { sinLeerSchema } from '@escena/tipos';
import {
  Avatar,
  CLASE_BOTON_ICONO,
  Dialogo,
  IconoAjustes,
  IconoBarras,
  IconoBeats,
  IconoCalendario,
  IconoCampana,
  IconoCargar,
  IconoCasa,
  IconoLapiz,
  IconoMensaje,
  IconoMenu,
  IconoMusica,
  Logo,
  OpcionMenu,
  unirClases,
} from '@/componentes/ui';
import { useContarPagina } from '@/componentes/navegacion/Marco';
import {
  CambioDeEspacio,
  MenuCuenta,
} from '@/componentes/navegacion/MenuCuenta';
import { llamarApi } from '@/lib/api';
import { cadaMientrasHayAlguien } from '@/lib/presencia';
import { useSesion } from '@/lib/sesion';

const SECCIONES = [
  { href: '/estudio', texto: 'Inicio', Icono: IconoCasa },
  { href: '/estudio/musica', texto: 'Mi música', Icono: IconoMusica },
  { href: '/estudio/beats', texto: 'Beats', Icono: IconoBeats },
  { href: '/estudio/agenda', texto: 'Agenda', Icono: IconoCalendario },
  { href: '/estudio/mensajes', texto: 'Mensajes', Icono: IconoMensaje },
  { href: '/estudio/estadisticas', texto: 'Estadísticas', Icono: IconoBarras },
  { href: '/estudio/perfil', texto: 'Editar perfil', Icono: IconoLapiz },
] as const;

const enSeccion = (ruta: string, href: string) =>
  href === '/estudio' ? ruta === href : ruta.startsWith(href);

function Marca() {
  return (
    <Link
      href="/estudio"
      aria-label="Escena Estudio, ir al inicio"
      className="inline-flex min-h-11 items-center gap-2 rounded-md"
    >
      <Logo tamano="sm" />
      <span className="rounded-full border border-borde bg-superficie px-2.5 py-0.5 text-leyenda font-semibold">
        Estudio
      </span>
    </Link>
  );
}

function Cuenta({ n }: { n: number }) {
  if (n === 0) return null;
  return (
    <span className="ml-auto rounded-full bg-reaccion px-2 py-0.5 text-leyenda font-bold text-fondo">
      {n > 99 ? '99+' : n}
      <span className="sr-only"> sin leer</span>
    </span>
  );
}

/**
 * Navegación de Escena Estudio: menú lateral en computador; en celular y tableta, barra
 * inferior con "Subir" al centro y lo demás en "Más". Sobrio: sin degradado de artista.
 */
export function MarcoEstudio({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { estudio, sinLeer } = useSesion();
  const [abierto, setAbierto] = useState<'cuenta' | 'mas' | null>(null);
  const [mensajes, setMensajes] = useState(0);
  const cerrar = () => setAbierto(null);
  useContarPagina();

  // Mensajes nuevos: se revisa al cambiar de página y cada medio minuto.
  useEffect(() => {
    let vigente = true;
    const mirar = async () => {
      const r = await llamarApi('GET', '/estudio/mensajes/sin-leer', {
        esquema: sinLeerSchema,
      });
      if (vigente && r.ok) setMensajes(r.datos.sinLeer);
    };
    void mirar();
    const parar = cadaMientrasHayAlguien(30_000, () => void mirar());
    return () => {
      vigente = false;
      parar();
    };
  }, [ruta]);

  if (!estudio) return null;
  const lateral = (activa: boolean) =>
    unirClases(
      'flex min-h-12 w-full items-center gap-4 rounded-md px-3 text-left font-semibold transition-colors duration-200 hover:bg-texto/6',
      activa ? 'bg-superficie text-texto' : 'text-texto-secundario',
    );
  const inferior = (activa: boolean) =>
    unirClases(
      'flex h-full w-full flex-col items-center justify-center gap-1 text-leyenda font-semibold',
      activa ? 'text-texto' : 'text-texto-secundario',
    );
  const campana = (
    <Link
      href="/notificaciones"
      aria-label={
        sinLeer > 0 ? `Notificaciones, ${sinLeer} sin leer` : 'Notificaciones'
      }
      className={`relative ${CLASE_BOTON_ICONO}`}
    >
      <IconoCampana className="size-6 shrink-0" />
      {sinLeer > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-2 right-2 size-2.5 rounded-full bg-reaccion"
        />
      )}
    </Link>
  );
  const enMas = ['/beats', '/mensajes', '/estadisticas', '/perfil', '/sets'];

  return (
    <>
      <a
        href="#contenido"
        className="sr-only rounded-md bg-texto px-4 py-3 font-semibold text-fondo focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Saltar al contenido
      </a>
      <nav
        aria-label="Estudio"
        className="fixed top-(--alto-prueba) bottom-0 left-0 z-20 hidden w-60 flex-col gap-1 overflow-x-hidden overflow-y-auto bg-campo px-3 pt-5 pb-24 [scrollbar-width:thin] xl:flex"
      >
        <div className="mb-3 pl-1">
          <Marca />
        </div>
        <Link
          href="/estudio/subir"
          className="mb-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accion font-semibold text-sobre-accion hover:brightness-110"
        >
          <IconoCargar />
          Subir música
        </Link>
        {SECCIONES.map(({ href, texto, Icono }) => {
          const activa = enSeccion(ruta, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={activa ? 'page' : undefined}
              className={lateral(activa)}
            >
              <Icono
                {...(Icono === IconoBarras || Icono === IconoLapiz
                  ? {}
                  : { relleno: activa })}
                className="size-6 shrink-0"
              />
              {texto}
              {href === '/estudio/mensajes' && <Cuenta n={mensajes} />}
            </Link>
          );
        })}
        <div className="mt-auto flex flex-col gap-1 pt-4">
          <CambioDeEspacio a="escuchar" />
          <Link href="/notificaciones" className={lateral(false)}>
            <IconoCampana className="size-6 shrink-0" />
            Notificaciones
            <Cuenta n={sinLeer} />
          </Link>
          <Link href="/ajustes" className={lateral(false)}>
            <IconoAjustes className="size-6 shrink-0" />
            Ajustes
          </Link>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setAbierto('cuenta')}
            className={lateral(false)}
          >
            <Avatar
              nombre={estudio.nombre}
              colores={estudio.colores}
              fotoUrl={estudio.fotoUrl}
              tamano="sm"
              className="-mx-2"
            />
            <span className="truncate text-texto">{estudio.nombre}</span>
          </button>
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col pb-[calc(var(--alto-nav)+72px)] xl:pl-60">
        <header className="vidrio sticky top-0 z-20 bg-fondo/80 xl:hidden">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
            <Marca />
            <div className="flex items-center">
              {campana}
              <button
                type="button"
                aria-label="Tu cuenta"
                aria-haspopup="dialog"
                onClick={() => setAbierto('cuenta')}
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
            </div>
          </div>
        </header>
        {children}
      </div>

      <nav
        aria-label="Secciones del estudio"
        className="barra-inferior vidrio fixed inset-x-0 bottom-0 z-30 bg-fondo/85 pb-[env(safe-area-inset-bottom)] xl:hidden"
      >
        <ul className="mx-auto flex h-16 max-w-lg">
          {[SECCIONES[0], SECCIONES[1]].map(({ href, texto, Icono }) => (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={enSeccion(ruta, href) ? 'page' : undefined}
                className={inferior(enSeccion(ruta, href))}
              >
                <Icono relleno={enSeccion(ruta, href)} className="size-6" />
                {texto}
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <Link
              href="/estudio/subir"
              aria-current={ruta === '/estudio/subir' ? 'page' : undefined}
              className={inferior(ruta === '/estudio/subir')}
            >
              <span className="flex h-7 w-11 items-center justify-center rounded-full bg-accion text-sobre-accion">
                <IconoCargar className="size-5" />
              </span>
              Subir
            </Link>
          </li>
          <li className="flex-1">
            <Link
              href="/estudio/agenda"
              aria-current={
                enSeccion(ruta, '/estudio/agenda') ? 'page' : undefined
              }
              className={inferior(enSeccion(ruta, '/estudio/agenda'))}
            >
              <IconoCalendario
                relleno={enSeccion(ruta, '/estudio/agenda')}
                className="size-6"
              />
              Agenda
            </Link>
          </li>
          <li className="flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setAbierto('mas')}
              className={`relative ${inferior(enMas.some((r) => ruta.startsWith(`/estudio${r}`)))}`}
            >
              <IconoMenu className="size-6" />
              Más
              {mensajes > 0 && (
                <span className="absolute top-2 right-1/4 size-2.5 rounded-full bg-reaccion">
                  <span className="sr-only">, tienes mensajes sin leer</span>
                </span>
              )}
            </button>
          </li>
        </ul>
      </nav>

      {abierto === 'cuenta' && (
        <MenuCuenta espacio="estudio" alCerrar={cerrar} />
      )}
      {abierto === 'mas' && (
        <Dialogo titulo="Más del estudio" alCerrar={cerrar}>
          <ul>
            {SECCIONES.slice(2)
              .filter((s) => s.href !== '/estudio/agenda')
              .map(({ href, texto, Icono }) => (
                <OpcionMenu
                  key={href}
                  icono={<Icono className="size-6" />}
                  href={href}
                  onClick={cerrar}
                >
                  {texto}
                  {href === '/estudio/mensajes' && <Cuenta n={mensajes} />}
                </OpcionMenu>
              ))}
            <li className="mt-2">
              <CambioDeEspacio a="escuchar" alCerrar={cerrar} />
            </li>
          </ul>
        </Dialogo>
      )}
    </>
  );
}
