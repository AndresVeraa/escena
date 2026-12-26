import { fechaLarga, haceCuanto, hora } from '@/lib/fechas';

export const HaceCuanto = ({ fecha }: { fecha: string }) => (
  <time
    dateTime={fecha}
    title={`${fechaLarga(fecha)}, ${hora(fecha)}`}
    // Entre el servidor y el navegador puede pasar de "5 min" a "6 min".
    suppressHydrationWarning
    className="text-leyenda text-texto-secundario"
  >
    {haceCuanto(fecha)}
  </time>
);
