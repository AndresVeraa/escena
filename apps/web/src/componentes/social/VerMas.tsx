import { Boton } from '@/componentes/ui';

export function VerMas({
  hayMas,
  cargando,
  error,
  masViejas,
}: {
  hayMas: boolean;
  cargando: boolean;
  error: string | null;
  masViejas: () => void;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      {hayMas && (
        <Boton
          variante="suave"
          onClick={masViejas}
          aria-disabled={cargando}
          className="self-center"
        >
          {cargando ? 'Cargando…' : 'Ver más'}
        </Boton>
      )}
    </>
  );
}
