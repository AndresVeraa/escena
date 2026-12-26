'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EscenaTocadiscos,
  type PintorTocadiscos,
} from '@/componentes/reproductor/temas/tocadiscos/EscenaTocadiscos';
import { crearGeometria } from '@/componentes/reproductor/temas/tocadiscos/geometria';
import { crearLado } from '@/componentes/reproductor/temas/lado';
import {
  FORMATOS_DISCO,
  manifiestoTocadiscosSchema,
  TEMA_TOCADISCOS,
  type FormatoDisco,
  type ManifiestoTocadiscos,
} from '@/componentes/reproductor/temas/tocadiscos/manifiesto';
import {
  estadoInstantaneo,
  type EstadoTocadiscos,
} from '@/componentes/reproductor/temas/tocadiscos/motor';

/** Anillos de muestra: los del EP de ejemplo "Entre ríos" (44, 45 y 38 segundos). */
const ANILLOS_DE_MUESTRA = crearLado([
  { id: 'a', duracionSegundos: 44 },
  { id: 'b', duracionSegundos: 45 },
  { id: 'c', duracionSegundos: 38 },
]).anillos;

/** Campos numéricos editables: ruta dentro del manifiesto y nombre visible. */
const camposDe = (formato: FormatoDisco): [string, string][] => [
  ['centro.x', 'Centro del plato · x'],
  ['centro.y', 'Centro del plato · y'],
  ['plato.radio', 'Radio del plato'],
  [`discos.${formato}.radio`, `Radio del disco de ${formato}"`],
  [`discos.${formato}.radioEtiqueta`, 'Radio de la etiqueta'],
  [`discos.${formato}.radioSurcoExterior`, 'Radio del surco exterior (inicio)'],
  [`discos.${formato}.radioSurcoInterior`, 'Radio del surco interior (final)'],
  ['anillo.ancho', 'Ancho de los anillos'],
  ['brazo.pivote.x', 'Pivote del brazo · x'],
  ['brazo.pivote.y', 'Pivote del brazo · y'],
  ['brazo.aguja.x', 'Punta de la aguja en reposo · x'],
  ['brazo.aguja.y', 'Punta de la aguja en reposo · y'],
  ['brazo.escalaLevantado', 'Escala del brazo levantado'],
  ['recorte.x', 'Recorte · x'],
  ['recorte.y', 'Recorte · y'],
  ['recorte.ancho', 'Recorte · ancho'],
  ['recorte.alto', 'Recorte · alto'],
  ['funda.escala', 'Funda · escala'],
  ['funda.separacion', 'Funda · separación'],
];

const leer = (objeto: unknown, ruta: string) =>
  ruta
    .split('.')
    .reduce<unknown>(
      (o, clave) => (o as Record<string, unknown>)[clave],
      objeto,
    ) as number;

function conValor(
  m: ManifiestoTocadiscos,
  ruta: string,
  valor: number,
): unknown {
  const copia = structuredClone(m) as unknown as Record<string, unknown>;
  const partes = ruta.split('.');
  let o = copia;
  for (const clave of partes.slice(0, -1))
    o = o[clave] as Record<string, unknown>;
  o[partes.at(-1)!] = valor;
  return copia;
}

export function Calibrador() {
  const [manifiesto, setManifiesto] =
    useState<ManifiestoTocadiscos>(TEMA_TOCADISCOS);
  const [error, setError] = useState<string | null>(null);
  const [angulo, setAngulo] = useState(0);
  const [elevacion, setElevacion] = useState(0);
  const [guias, setGuias] = useState(true);
  const [copiado, setCopiado] = useState(false);
  const [formato, setFormato] = useState<FormatoDisco>('12');
  const pintor = useRef<PintorTocadiscos>(null);
  const geo = useMemo(() => crearGeometria(manifiesto), [manifiesto]);

  useEffect(() => {
    const base: EstadoTocadiscos = estadoInstantaneo(
      {
        modo: 'detenido',
        soporteId: 'muestra',
        lado: 0,
        formato,
        progreso: 0,
        pausadoDesde: null,
        espera: { id: 0, pendiente: false },
        arrastre: null,
      },
      geo,
      0,
    );
    pintor.current?.pintar({
      ...base,
      brazo: { angulo, elevacion, ciclo: false },
    });
  }, [geo, angulo, elevacion, manifiesto, formato]);

  function cambiar(ruta: string, texto: string) {
    const valor = Number(texto);
    if (!Number.isFinite(valor)) return;
    const resultado = manifiestoTocadiscosSchema.safeParse(
      conValor(manifiesto, ruta, valor),
    );
    if (resultado.success) {
      setManifiesto(resultado.data);
      setError(null);
    } else {
      setError(resultado.error.issues.map((i) => i.message).join(' '));
    }
  }

  const { centro, brazo } = manifiesto;
  const disco = manifiesto.discos[formato];
  const g = geo.formatos[formato];
  // Redondeado: el servidor y el navegador calculan senos y cosenos con distinta precisión.
  const sinRedondear = geo.puntaEn(angulo);
  const punta = {
    x: Math.round(sinRedondear.x * 100) / 100,
    y: Math.round(sinRedondear.y * 100) / 100,
  };
  const json = JSON.stringify(manifiesto, null, 2);

  return (
    <main className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex flex-col gap-4">
        <h1 className="text-h1">Calibrar tocadiscos</h1>
        <p className="text-texto-secundario">
          Ajusta las medidas hasta que las guías coincidan con las capas.
          Medidas en píxeles del lienzo de {manifiesto.lienzo} px. Copia el
          manifiesto en <code>temas/tocadiscos/tema.json</code>.
        </p>
        <EscenaTocadiscos
          ref={pintor}
          manifiesto={manifiesto}
          disco={{
            titulo: 'Entre ríos',
            artista: 'Artista de ejemplo',
            portadaUrl: '/demo/portada-entre-rios.webp',
            formato,
            anillos: ANILLOS_DE_MUESTRA,
          }}
          encima={
            guias && (
              <svg
                viewBox={`0 0 ${manifiesto.lienzo} ${manifiesto.lienzo}`}
                className="tocadiscos-capa"
              >
                <g fill="none" strokeWidth="1.5">
                  <circle
                    cx={centro.x}
                    cy={centro.y}
                    r={manifiesto.plato.radio}
                    stroke="#7DD3FC"
                  />
                  <circle
                    cx={centro.x}
                    cy={centro.y}
                    r={disco.radio}
                    stroke="#F2B705"
                  />
                  <circle
                    cx={centro.x}
                    cy={centro.y}
                    r={disco.radioSurcoExterior}
                    stroke="#4ADE80"
                    strokeDasharray="6 4"
                  />
                  <circle
                    cx={centro.x}
                    cy={centro.y}
                    r={disco.radioSurcoInterior}
                    stroke="#4ADE80"
                    strokeDasharray="6 4"
                  />
                  <circle
                    cx={centro.x}
                    cy={centro.y}
                    r={disco.radioEtiqueta}
                    stroke="#FF6B6B"
                  />
                  <circle
                    cx={brazo.pivote.x}
                    cy={brazo.pivote.y}
                    r={Math.hypot(
                      brazo.aguja.x - brazo.pivote.x,
                      brazo.aguja.y - brazo.pivote.y,
                    )}
                    stroke="#FAF8F5"
                    strokeOpacity="0.35"
                    strokeDasharray="2 6"
                  />
                </g>
                <path
                  d={`M${centro.x - 10} ${centro.y}h20M${centro.x} ${centro.y - 10}v20`}
                  stroke="#F2B705"
                  strokeWidth="2"
                />
                <path
                  d={`M${brazo.pivote.x - 12} ${brazo.pivote.y}h24M${brazo.pivote.x} ${brazo.pivote.y - 12}v24`}
                  stroke="#FF5A5F"
                  strokeWidth="2.5"
                />
                <circle cx={punta.x} cy={punta.y} r="5" fill="#FF5A5F" />
                <rect
                  x={manifiesto.recorte.x}
                  y={manifiesto.recorte.y}
                  width={manifiesto.recorte.ancho}
                  height={manifiesto.recorte.alto}
                  fill="none"
                  stroke="#B5B0A8"
                  strokeDasharray="10 6"
                />
              </svg>
            )
          }
        />
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span>Ángulo del brazo: {angulo.toFixed(2)}°</span>
            <input
              type="range"
              min={0}
              max={geo.anguloMasCercano}
              step={0.05}
              value={angulo}
              onChange={(e) => setAngulo(Number(e.target.value))}
              className="h-11 accent-accion"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Elevación: {elevacion.toFixed(2)}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={elevacion}
              onChange={(e) => setElevacion(Number(e.target.value))}
              className="h-11 accent-accion"
            />
          </label>
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Tamaño del disco"
        >
          {FORMATOS_DISCO.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={formato === f}
              onClick={() => setFormato(f)}
              className="h-11 rounded-md border border-borde bg-superficie px-4 hover:bg-texto/12 aria-pressed:border-accion aria-pressed:text-accion"
            >
              Disco de {f} pulgadas (
              {manifiesto.discos[f].rpm.toFixed(f === '12' ? 2 : 0)} rpm)
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ['Reposo', 0],
            ['Borde del disco', g.anguloBordeDisco],
            ['Inicio (surco exterior)', g.anguloInicio],
            ['Final (surco interior)', g.anguloFin],
          ].map(([nombre, valor]) => (
            <button
              key={nombre as string}
              type="button"
              onClick={() => setAngulo(valor as number)}
              className="h-11 rounded-md border border-borde bg-superficie px-4 hover:bg-texto/12"
            >
              {nombre} · {(valor as number).toFixed(2)}°
            </button>
          ))}
          <label className="inline-flex h-11 items-center gap-2 px-2">
            <input
              type="checkbox"
              checked={guias}
              onChange={(e) => setGuias(e.target.checked)}
              className="size-5"
            />
            Mostrar guías
          </label>
        </div>
      </div>

      <aside className="flex flex-col gap-3">
        {camposDe(formato).map(([ruta, nombre]) => (
          <label
            key={`${formato}-${ruta}`}
            className="flex items-center justify-between gap-3"
          >
            <span>{nombre}</span>
            <input
              type="number"
              step={
                ruta.includes('escala') || ruta.includes('separacion')
                  ? 0.01
                  : 0.5
              }
              defaultValue={leer(manifiesto, ruta)}
              onChange={(e) => cambiar(ruta, e.target.value)}
              className="h-11 w-28 rounded-sm border border-borde bg-campo px-2 text-right tabular-nums"
            />
          </label>
        ))}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(json);
            setCopiado(true);
          }}
          className="h-12 rounded-full bg-accion px-6 font-semibold text-sobre-accion"
        >
          {copiado ? 'Manifiesto copiado' : 'Copiar manifiesto'}
        </button>
        <pre
          className="max-h-80 overflow-auto rounded-md bg-campo p-3 text-leyenda"
          data-manifiesto
        >
          {json}
        </pre>
      </aside>
    </main>
  );
}
