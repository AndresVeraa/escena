import Link from 'next/link';
import { unirClases } from '@/componentes/ui';

/** "Crear cuenta" e "Iniciar sesión": dos páginas, así que son enlaces. */
export function Pestanas({ actual }: { actual: 'registro' | 'entrar' }) {
  const opciones = [
    { id: 'registro', texto: 'Crear cuenta' },
    { id: 'entrar', texto: 'Iniciar sesión' },
  ] as const;
  return (
    <nav aria-label="Tu cuenta" className="grid grid-cols-2">
      {opciones.map((o) => (
        <Link
          key={o.id}
          href={`/${o.id}`}
          aria-current={o.id === actual ? 'page' : undefined}
          className={unirClases(
            'flex min-h-12 items-center justify-center border-b-2 font-semibold transition-colors duration-200',
            o.id === actual
              ? 'border-accion text-texto'
              : 'border-borde text-texto-secundario hover:text-texto',
          )}
        >
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}
