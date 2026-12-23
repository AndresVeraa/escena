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

export function IconoPlataforma({
  plataforma,
  ...p
}: PropsIcono & { plataforma: Plataforma }) {
  const Icono = PLATAFORMAS[plataforma];
  return <Icono {...p} />;
}
