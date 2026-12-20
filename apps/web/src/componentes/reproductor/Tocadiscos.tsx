'use client';

import { useRef, useState, type PointerEvent } from 'react';
import {
  ANGULO_REPOSO,
  anguloParaProgreso,
  CENTRO_DISCO,
  LARGO_BRAZO,
  PIVOTE_BRAZO,
  progresoParaPunto,
  recortar,
} from '@/lib/tocadiscos-geometria';

type PropsTocadiscos = {
  titulo: string;
  artista: string;
  portadaUrl: string;
  reproduciendo: boolean;
  /** Progreso de la canción, de 0 a 1. */
  progreso: number;
  /** Al soltar la aguja en otro punto del disco. */
  onBuscar: (progreso: number) => void;
};

const { x: cx, y: cy } = CENTRO_DISCO;
const { x: px, y: py } = PIVOTE_BRAZO;

/**
 * Piel "Tocadiscos" del reproductor. Diseño original: evoca un tocadiscos sin copiar
 * ningún modelo real. Todo es decorativo para los lectores de pantalla: los mismos
 * controles existen como botones y como barra de progreso fuera del dibujo.
 */
export function Tocadiscos({
  titulo,
  artista,
  portadaUrl,
  reproduciendo,
  progreso,
  onBuscar,
}: PropsTocadiscos) {
  const svg = useRef<SVGSVGElement>(null);
  const [arrastre, setArrastre] = useState<number | null>(null);

  // Con pausa, el brazo se queda donde va la canción, pero "levantado" (más sombra).
  const angulo =
    arrastre !== null
      ? anguloParaProgreso(arrastre)
      : progreso > 0 || reproduciendo
        ? anguloParaProgreso(progreso)
        : ANGULO_REPOSO;

  function puntoEnSvg(evento: PointerEvent): { x: number; y: number } | null {
    const elemento = svg.current;
    const matriz = elemento?.getScreenCTM();
    if (!elemento || !matriz) return null;
    const punto = new DOMPoint(evento.clientX, evento.clientY).matrixTransform(
      matriz.inverse(),
    );
    return { x: punto.x, y: punto.y };
  }

  function alPresionar(evento: PointerEvent<SVGGElement>) {
    evento.currentTarget.setPointerCapture(evento.pointerId);
    const punto = puntoEnSvg(evento);
    if (punto) setArrastre(progresoParaPunto(punto.x, punto.y));
  }

  function alMover(evento: PointerEvent<SVGGElement>) {
    if (arrastre === null) return;
    const punto = puntoEnSvg(evento);
    if (punto) setArrastre(progresoParaPunto(punto.x, punto.y));
  }

  function alSoltar() {
    if (arrastre !== null) onBuscar(arrastre);
    setArrastre(null);
  }

  const levantado = !reproduciendo || arrastre !== null;
  const surcos = [108, 100, 92, 84, 76, 68, 60, 52];

  return (
    <svg
      ref={svg}
      viewBox="0 0 320 320"
      className="h-auto w-full max-w-[22rem] select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tocadiscos-base" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2A2D33" />
          <stop offset="1" stopColor="#16181C" />
        </linearGradient>
        <radialGradient id="tocadiscos-brillo" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FAF8F5" stopOpacity="0.12" />
          <stop offset="0.5" stopColor="#FAF8F5" stopOpacity="0" />
        </radialGradient>
        <clipPath id="tocadiscos-etiqueta">
          <circle cx={cx} cy={cy} r="38" />
        </clipPath>
      </defs>

      {/* Base */}
      <rect
        x="6"
        y="6"
        width="308"
        height="308"
        rx="28"
        fill="url(#tocadiscos-base)"
        stroke="#3A3D44"
        strokeWidth="2"
      />
      <circle
        cx="40"
        cy="40"
        r="14"
        fill="#1E2025"
        stroke="#3A3D44"
        strokeWidth="2"
      />
      {/* Adorno fijo del costado: no es un control (correcciones-para-codigo.md). */}
      <rect x="290" y="210" width="8" height="70" rx="4" fill="#1E2025" />

      {/* Plato */}
      <circle
        cx={cx}
        cy={cy}
        r="124"
        fill="#0E0F12"
        stroke="#8C9099"
        strokeWidth="3"
      />

      {/* Disco: gira solo mientras suena (y nunca con "reducir movimiento"). */}
      <g
        className="tocadiscos-disco"
        data-girando={reproduciendo && arrastre === null}
      >
        <circle cx={cx} cy={cy} r="116" fill="#111214" />
        {surcos.map((r) => (
          <circle
            key={r}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#24262B"
            strokeWidth="1.2"
          />
        ))}
        <image
          href={portadaUrl}
          x={cx - 38}
          y={cy - 38}
          width="76"
          height="76"
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#tocadiscos-etiqueta)"
        />
        <circle cx={cx} cy={cy} r="38" fill="#0B0D10" opacity="0.45" />
        {/* Etiqueta del vinilo: nombre real de la canción y del artista. */}
        <text
          x={cx}
          y={cy - 10}
          textAnchor="middle"
          fill="#FAF8F5"
          fontSize="8"
          fontWeight="600"
          className="font-sans"
        >
          {recortar(artista, 18)}
        </text>
        <text
          x={cx}
          y={cy + 18}
          textAnchor="middle"
          fill="#FAF8F5"
          fontSize="9"
          fontWeight="700"
          className="font-display"
        >
          {recortar(titulo, 16)}
        </text>
      </g>
      <circle
        cx={cx}
        cy={cy}
        r="116"
        fill="url(#tocadiscos-brillo)"
        pointerEvents="none"
      />
      <circle cx={cx} cy={cy} r="4" fill="#C9CCD2" />

      {/* Brazo: sigue el progreso; se puede arrastrar (la barra de progreso hace lo mismo). */}
      <g
        className="tocadiscos-brazo cursor-grab touch-none active:cursor-grabbing"
        data-arrastrando={arrastre !== null}
        transform={`rotate(${angulo} ${px} ${py})`}
        onPointerDown={alPresionar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={() => setArrastre(null)}
      >
        {/* Área amplia para agarrarlo con el dedo. */}
        <line
          x1={px}
          y1={py}
          x2={px + LARGO_BRAZO}
          y2={py}
          stroke="transparent"
          strokeWidth="36"
        />
        <line
          x1={px}
          y1={py + (levantado ? 6 : 3)}
          x2={px + LARGO_BRAZO - 6}
          y2={py + (levantado ? 6 : 3)}
          stroke="#000"
          strokeOpacity={levantado ? 0.45 : 0.3}
          strokeWidth="7"
          strokeLinecap="round"
        />
        <line
          x1={px}
          y1={py}
          x2={px + LARGO_BRAZO - 14}
          y2={py}
          stroke="#C9CCD2"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect
          x={px + LARGO_BRAZO - 18}
          y={py - 7}
          width="22"
          height="14"
          rx="3"
          fill="#8C9099"
        />
        <rect
          x={px + LARGO_BRAZO - 2}
          y={py - 2}
          width="4"
          height="4"
          fill="#F2B705"
        />
      </g>
      <circle
        cx={px}
        cy={py}
        r="18"
        fill="#1E2025"
        stroke="#8C9099"
        strokeWidth="2"
      />
      <circle cx={px} cy={py} r="7" fill="#C9CCD2" />
    </svg>
  );
}
