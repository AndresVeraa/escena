import { unirClases } from "./unir-clases";

type PropsLogo = {
  /** Muestra la palabra "Escena" junto a la figura. */
  conTexto?: boolean;
  /** Alto de la figura en píxeles. */
  tamano?: number;
  /**
   * Color de las dos piezas negras. Sobre el fondo obsidiana casi no se ven,
   * por eso se puede cambiar (pendiente de decidir cuál queda como oficial).
   */
  colorPiezasOscuras?: string;
  className?: string;
};

/** Logo oficial de Escena: figura geométrica roja, amarilla y negra (sistema de diseño v1). */
export function Logo({
  conTexto = true,
  tamano = 40,
  colorPiezasOscuras = "#121212",
  className,
}: PropsLogo) {
  return (
    <span className={unirClases("inline-flex items-center gap-3", className)}>
      <svg
        viewBox="0 0 100 100"
        width={tamano}
        height={tamano}
        // Con texto, la figura es decorativa; sin texto, ella misma dice "Escena".
        {...(conTexto ? { "aria-hidden": true } : { role: "img", "aria-label": "Escena" })}
        focusable="false"
      >
        <path fill={colorPiezasOscuras} d="M0 0H50A25 25 0 0 1 25 25Z" />
        <path fill="#D92323" d="M0 0L50 50H0Z" />
        <path fill="#F2B705" d="M50 0H100A50 50 0 0 1 50 50Z" />
        <path fill="#D92323" d="M50 50V100H0A50 50 0 0 1 50 50Z" />
        <path fill="#F2B705" d="M50 50H100V75H75Z" />
        <path fill={colorPiezasOscuras} d="M75 75H100V100H50A25 25 0 0 1 75 75Z" />
      </svg>
      {conTexto && (
        <span
          className="font-display font-bold leading-none tracking-tight text-texto"
          style={{ fontSize: tamano * 0.8 }}
        >
          Escena
        </span>
      )}
    </span>
  );
}
