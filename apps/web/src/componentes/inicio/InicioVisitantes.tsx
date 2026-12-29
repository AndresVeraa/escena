import Link from 'next/link';
import { explorarSchema, TERMINOS } from '@escena/tipos';
import { ListaCanciones } from '@/componentes/canciones/FilaCancion';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';
import { Seccion } from '@/componentes/navegacion/Seccion';
import { CarruselArtistas } from '@/componentes/social/ListaArtistas';
import { CLASE_ENLACE_SUAVE } from '@/componentes/ui';
import { pedirApi } from '@/lib/servidor';

const PASOS = [
  [
    'Descubre',
    'Busca por ciudad o por género y escucha completo, sin crear una cuenta.',
  ],
  [
    'Conoce la historia',
    'Cada canción puede traer cómo nació y quiénes trabajaron en ella.',
  ],
  [
    'Síguelos',
    'Con tu cuenta, lo que publican aparece en tu inicio en orden, sin anuncios.',
  ],
] as const;

/** Presentación para quien llega sin cuenta. */
export async function InicioVisitantes() {
  const explorar = await pedirApi('/explorar', explorarSchema);
  return (
    <>
      <BarraSuperior />
      <Pagina>
        <section
          aria-labelledby="titulo-inicio"
          className="flex max-w-3xl flex-col items-start gap-5 py-6 md:py-12"
        >
          <h1 id="titulo-inicio" className="text-h1 md:text-display">
            La música independiente de Colombia, con historia.
          </h1>
          <p className="max-w-prose text-texto-secundario">
            Escucha a los artistas de tu ciudad y conoce la historia detrás de
            cada canción. Sin anuncios, y tu feed sin algoritmos.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/explorar"
              className="inline-flex h-[52px] items-center rounded-full bg-accion px-6 text-boton text-sobre-accion transition-[filter] duration-200 hover:brightness-110"
            >
              Explorar la escena
            </Link>
            <Link href="/registro" className={`${CLASE_ENLACE_SUAVE} h-[52px]`}>
              Crear cuenta
            </Link>
          </div>
        </section>

        {explorar && explorar.artistas.length > 0 && (
          <Seccion titulo="Conoce a los artistas" verTodo="/explorar">
            <CarruselArtistas artistas={explorar.artistas.slice(0, 8)} />
          </Seccion>
        )}
        {explorar && explorar.nuevos.length > 0 && (
          <Seccion titulo="Música nueva">
            <ListaCanciones canciones={explorar.nuevos.slice(0, 5)} />
          </Seccion>
        )}

        <Seccion titulo="Cómo funciona" id="como-funciona">
          <ol className="grid gap-8 md:grid-cols-3">
            {PASOS.map(([titulo, texto], i) => (
              <li key={titulo} className="flex flex-col gap-1">
                <h3 className="text-h3">
                  {i + 1}. {titulo}
                </h3>
                <p className="text-texto-secundario">{texto}</p>
              </li>
            ))}
          </ol>
        </Seccion>

        <Seccion titulo="Para artistas" id="para-artistas">
          <div className="flex max-w-prose flex-col gap-3">
            <p>
              Tu perfil en Escena es también tu portafolio: tu música, la
              historia de cada canción, tus fechas y los enlaces a tus
              plataformas. Es gratis para ti, siempre.
            </p>
            <p className="text-texto-secundario">
              Empezamos en Cúcuta y Norte de Santander. Por ahora, los artistas
              entran con invitación.
            </p>
            <Link
              href="/estudio/solicitud"
              className={`self-start ${CLASE_ENLACE_SUAVE}`}
            >
              Hago música
            </Link>
          </div>
        </Seccion>

        <footer className="text-texto-secundario">
          <Link
            href="/privacidad"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Política de privacidad
          </Link>
          {TERMINOS && (
            <Link
              href="/terminos"
              className="ml-4 inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Términos de uso
            </Link>
          )}
        </footer>
      </Pagina>
    </>
  );
}
