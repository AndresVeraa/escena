import type { SVGProps } from 'react';
import type { Plataforma } from '@escena/tipos';

/**
 * Íconos de Escena. Son decorativos (aria-hidden): el texto o el aria-label
 * del botón dice qué hace. Heredan el color del texto (currentColor).
 */
type PropsIcono = SVGProps<SVGSVGElement>;

function Base({ children, className = 'size-5', ...resto }: PropsIcono) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...resto}
    >
      {children}
    </svg>
  );
}

/** En la pestaña activa los íconos de navegación van rellenos. */
type PropsRelleno = PropsIcono & { relleno?: boolean };
const lleno = (relleno?: boolean) => (relleno ? 'currentColor' : 'none');

export const IconoCasa = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <path
      d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"
      fill={lleno(relleno)}
    />
    {!relleno && <path d="M10 20v-5h4v5" />}
  </Base>
);
export const IconoBrujula = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" fill={lleno(relleno)} />
    <path
      d="m15.5 8.5-2 5-5 2 2-5z"
      className={relleno ? 'fill-fondo stroke-fondo' : undefined}
    />
  </Base>
);
export const IconoColeccion = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <path d="M5 4v16M10 4v16" />
    <path d="m14 5 3.5-1L21 19l-3.5 1z" fill={lleno(relleno)} />
  </Base>
);
export const IconoCampana = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <path
      d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z"
      fill={lleno(relleno)}
    />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </Base>
);
export const IconoCorazon = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <path
      d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z"
      fill={lleno(relleno)}
    />
  </Base>
);
export const IconoComentario = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M20 12a7 7 0 0 1-7 7H4l2-3a7 7 0 0 1-1-4 7 7 0 0 1 7-7h1a7 7 0 0 1 7 7z" />
  </Base>
);
export const IconoMas = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
);
export const IconoPuntos = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />
  </Base>
);
export const IconoBuscar = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Base>
);
export const IconoAjustes = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Base>
);
export const IconoBandera = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M6 21V4h11l-2 4 2 4H6" />
  </Base>
);
export const IconoArrastrar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 9h14M5 15h14" />
  </Base>
);
export const IconoLista = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 6h12M4 11h12M4 16h7M18 12v7M14.5 15.5h7" />
  </Base>
);
export const IconoAleatorio = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.6 0 2.700-1 3.600-2.300M13.500 9.200C14.400 8 15.400 7 17 7h3M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500" />
  </Base>
);
export const IconoOnda = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4" />
  </Base>
);
export const IconoCerrar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Base>
);
export const IconoLapiz = (p: PropsIcono) => (
  <Base {...p}>
    <path d="m4 20 1-4L16 5l3 3L8 19z" />
  </Base>
);

export const IconoPlay = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />
  </Base>
);
export const IconoPausa = (p: PropsIcono) => (
  <Base {...p}>
    <rect
      x="6"
      y="4.5"
      width="4"
      height="15"
      rx="1"
      fill="currentColor"
      stroke="none"
    />
    <rect
      x="14"
      y="4.5"
      width="4"
      height="15"
      rx="1"
      fill="currentColor"
      stroke="none"
    />
  </Base>
);
export const IconoAnterior = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M18 5v14L8 12z" fill="currentColor" stroke="none" />
    <path d="M6 5v14" strokeWidth="2.5" />
  </Base>
);
export const IconoSiguiente = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M6 5v14l10-7z" fill="currentColor" stroke="none" />
    <path d="M18 5v14" strokeWidth="2.5" />
  </Base>
);
export const IconoSubir = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M6 15l6-6 6 6" />
  </Base>
);
export const IconoBajar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M6 9l6 6 6-6" />
  </Base>
);
export const IconoAtras = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M15 18l-6-6 6-6" />
  </Base>
);
export const IconoCompartir = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 3v12M7 8l5-5 5 5" />
    <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </Base>
);
export const IconoLibro = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4H9a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2.5H3.5A1.5 1.5 0 0 1 2 16z" />
    <path d="M22 5.5A1.5 1.5 0 0 0 20.5 4H15a3 3 0 0 0-3 3v13a2.5 2.5 0 0 1 2.5-2.5h6a1.5 1.5 0 0 0 1.5-1.5z" />
  </Base>
);
export const IconoDisco = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.5" />
  </Base>
);
export const IconoBoleto = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
    <path d="M13 6v2M13 11v2M13 16v2" />
  </Base>
);
export const IconoBolsa = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 8h14l-1 12H6z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </Base>
);
export const IconoMaletin = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </Base>
);
export const IconoUbicacion = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Base>
);
export const IconoEstrella = (p: PropsIcono) => (
  <Base {...p}>
    <path
      d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"
      fill="currentColor"
      stroke="none"
    />
  </Base>
);
export const IconoExterno = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Base>
);

export const IconoPersona = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Base>
);
export const IconoCorreo = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3.5 7l8.5 6 8.5-6" />
  </Base>
);
export const IconoCandado = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Base>
);
export const IconoEscudo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
  </Base>
);
export const IconoOjo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Base>
);
export const IconoOjoCerrado = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M10 5.2A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.800M6.5 6.600A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5-1.3" />
    <path d="M9.9 9.900a3 3 0 0 0 4.2 4.200M3 3l18 18" />
  </Base>
);
export const IconoSalir = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5" />
    <path d="M15 8l4 4-4 4M19 12H9" />
  </Base>
);
export const IconoDescargar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 3v12M7 11l5 5 5-5M5 21h14" />
  </Base>
);
export const IconoBasura = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
  </Base>
);
export const IconoCheck = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 12.5l4.5 4.500L19 7.5" />
  </Base>
);
export const IconoReloj = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Base>
);

/** Íconos de plataformas, simplificados y en blanco monocromo (correcciones-para-codigo.md). */
const PLATAFORMAS: Record<Plataforma, (p: PropsIcono) => React.JSX.Element> = {
  spotify: (p) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" />
      <path
        d="M7 9.5c3.5-1 7-.7 10 1M7.6 12.6c2.9-.8 5.7-.5 8.2.9M8.2 15.5c2.2-.5 4.3-.3 6.2.7"
        stroke="#0B0D10"
        strokeWidth="1.6"
      />
    </Base>
  ),
  youtube: (p) => (
    <Base {...p}>
      <rect
        x="2"
        y="5"
        width="20"
        height="14"
        rx="4"
        fill="currentColor"
        stroke="none"
      />
      <path d="M10 9v6l5-3z" fill="#0B0D10" stroke="none" />
    </Base>
  ),
  'apple-music': (p) => (
    <Base {...p}>
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        fill="currentColor"
        stroke="none"
      />
      <path d="M10 16.5V8l6-1.5V15" stroke="#0B0D10" strokeWidth="1.6" />
      <circle cx="8.6" cy="16.5" r="1.5" fill="#0B0D10" stroke="none" />
      <circle cx="14.6" cy="15" r="1.5" fill="#0B0D10" stroke="none" />
    </Base>
  ),
  soundcloud: (p) => (
    <Base {...p}>
      <path
        d="M10 17V9.5a5 5 0 0 1 9.6 2A3 3 0 0 1 19 17z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M2 15v2M4.5 13v4M7 11.5V17" strokeWidth="1.8" />
    </Base>
  ),
};

// --- Escena Estudio ---
export const IconoMusica = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <path d="M9 18V6l11-2v12" />
    <circle cx="6.5" cy="18" r="2.5" fill={lleno(relleno)} />
    <circle cx="17.5" cy="16" r="2.5" fill={lleno(relleno)} />
  </Base>
);
export const IconoCalendario = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <rect x="4" y="5" width="16" height="15" rx="2" fill={lleno(relleno)} />
    <path d="M8 3v4M16 3v4" />
    <path d="M4 10h16" className={relleno ? 'stroke-fondo' : undefined} />
  </Base>
);
export const IconoBarras = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 20v-7M12 20V5M19 20v-10" />
  </Base>
);
export const IconoBeats = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <rect x="4" y="4" width="7" height="7" rx="1.5" fill={lleno(relleno)} />
    <rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" />
    <rect x="13" y="13" width="7" height="7" rx="1.5" fill={lleno(relleno)} />
  </Base>
);
export const IconoMensaje = ({ relleno, ...p }: PropsRelleno) => (
  <Base {...p}>
    <path
      d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4z"
      fill={lleno(relleno)}
    />
  </Base>
);
export const IconoMicrofono = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Base>
);
export const IconoAlerta = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 4 3 19h18zM12 10v4M12 16.5v.5" />
  </Base>
);
export const IconoEnviar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 12 20 4l-5 16-3.5-6.5z" />
  </Base>
);
export const IconoAudifonos = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 16v-3a8 8 0 0 1 16 0v3" />
    <path d="M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z" />
  </Base>
);
export const IconoCargar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </Base>
);
export const IconoFoto = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="2" />
    <circle cx="9" cy="10" r="1.5" />
    <path d="m4 17 5-4 3 2.5L16 12l4.5 4" />
  </Base>
);
export const IconoParar = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" />
  </Base>
);
export const IconoMenu = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Base>
);
export const IconoBloquear = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m6 6 12 12" />
  </Base>
);
export const IconoFiltros = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </Base>
);

export function IconoPlataforma({
  plataforma,
  ...p
}: PropsIcono & { plataforma: Plataforma }) {
  const Icono = PLATAFORMAS[plataforma];
  return <Icono {...p} />;
}
