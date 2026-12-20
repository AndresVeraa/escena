import { unirClases } from './unir-clases';

type PropsLogo = {
  /** Muestra la palabra "Escena" junto a la figura. */
  conTexto?: boolean;
  /** Tamaño: sm (32 px), md (40 px) o lg (56 px). */
  tamano?: keyof typeof tamanos;
  /**
   * Fondo sobre el que va el logo. En fondo oscuro, las dos piezas negras pasan a
   * blanco cálido para que se vean (versión B); en fondo claro quedan negras (versión A).
   */
  fondo?: 'oscuro' | 'claro';
  className?: string;
};

// Tamaños fijos con clases: la CSP estricta no permite estilos en línea.
const tamanos = {
  sm: { figura: 32, texto: 'text-[26px]' },
  md: { figura: 40, texto: 'text-[32px]' },
  lg: { figura: 56, texto: 'text-[44px]' },
} as const;

/** Logo oficial de Escena: figura geométrica roja, amarilla y negra (sistema de diseño v1). */
export function Logo({
  conTexto = true,
  tamano = 'md',
  fondo = 'oscuro',
  className,
}: PropsLogo) {
  const colorPiezasOscuras = fondo === 'oscuro' ? '#FAF8F5' : '#121212';
  return (
    <span className={unirClases('inline-flex items-center gap-3', className)}>
      <svg
        viewBox="0 0 100 100"
        width={tamanos[tamano].figura}
        height={tamanos[tamano].figura}
        // Con texto, la figura es decorativa; sin texto, ella misma dice "Escena".
        {...(conTexto
          ? { 'aria-hidden': true }
          : { role: 'img', 'aria-label': 'Escena' })}
        focusable="false"
      >
        <path fill={colorPiezasOscuras} d="M0 0H50A25 25 0 0 1 25 25Z" />
        <path fill="#D92323" d="M0 0L50 50H0Z" />
        <path fill="#F2B705" d="M50 0H100A50 50 0 0 1 50 50Z" />
        <path fill="#D92323" d="M50 50V100H0A50 50 0 0 1 50 50Z" />
        <path fill="#F2B705" d="M50 50H100V75H75Z" />
        <path
          fill={colorPiezasOscuras}
          d="M75 75H100V100H50A25 25 0 0 1 75 75Z"
        />
      </svg>
      {conTexto && (
        <span
          className={unirClases(
            'font-display font-bold leading-none tracking-tight',
            tamanos[tamano].texto,
            fondo === 'oscuro' ? 'text-texto' : 'text-marca-negro',
          )}
        >
          Escena
        </span>
      )}
    </span>
  );
}
