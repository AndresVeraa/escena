'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EscenaCasete,
  type PintorCasete,
} from '@/componentes/reproductor/temas/casete/EscenaCasete';
import { cuentaDelContador } from '@/componentes/reproductor/temas/casete/cinta';
import {
  cajaDeTecla,
  geometriaCasete,
  manifiestoCaseteSchema,
  TEMA_CASETE,
  type ManifiestoCasete,
} from '@/componentes/reproductor/temas/casete/manifiesto';
import {
  estadoInstantaneo,
  TECLAS,
  type FormatoCasete,
  type Tecla,
} from '@/componentes/reproductor/temas/casete/motor';

/** Duración de muestra: el EP de ejemplo "Entre ríos" (44 + 45 + 38 segundos). */
const DURACION_MUESTRA = 127;

const NOMBRES_TECLA: Record<Tecla, string> = {
  expulsar: 'Expulsar',
  retroceder: 'Retroceder',
  reproducir: 'Reproducir',
  adelantar: 'Adelantar',
  detener: 'Detener',
  pausa: 'Pausa',
};

/** Campos numéricos editables: ruta dentro del manifiesto y nombre visible. */
const CAMPOS: [string, string][] = [
  ['carretes.izquierdo.x', 'Eje izquierdo · x'],
  ['carretes.izquierdo.y', 'Eje izquierdo · y'],
  ['carretes.derecho.x', 'Eje derecho · x'],
  ['carretes.derecho.y', 'Eje derecho · y'],
  ['carretes.radioEje', 'Radio del eje'],
  ['carretes.rollo.eje', 'Rollo vacío · radio'],
  ['carretes.rollo.lleno.normal', 'Rollo lleno (casete normal)'],
  ['carretes.rollo.lleno.corto', 'Rollo lleno (casete corto)'],
  ['etiqueta.titulo.y', 'Etiqueta · línea del título'],
  ['etiqueta.titulo.tamano', 'Etiqueta · tamaño del título'],
  ['etiqueta.artista.y', 'Etiqueta · línea del artista'],
  ['etiqueta.artista.tamano', 'Etiqueta · tamaño del artista'],
  ['teclas.margen', 'Teclas · margen sobre el hueco'],
  ['teclas.hundimiento', 'Teclas · hundimiento'],
  ['teclas.icono.y', 'Teclas · altura del ícono'],
  ['teclas.icono.tamano', 'Teclas · tamaño del ícono'],
  ['medidores.pivote.x', 'Pivote de la aguja izquierda · x'],
  ['medidores.pivote.y', 'Pivote de la aguja izquierda · y'],
  ['medidores.separacion', 'Separación entre medidores'],
  ['medidores.angulo', 'Recorrido de la aguja (°)'],
  ['contador.x', 'Contador · x'],
  ['contador.y', 'Contador · y'],
  ['contador.ancho', 'Contador · ancho'],
  ['contador.alto', 'Contador · alto'],
  ['ventana.x', 'Ventana · x'],
  ['ventana.y', 'Ventana · y'],
  ['ventana.ancho', 'Ventana · ancho'],
  ['ventana.alto', 'Ventana · alto'],
  ['puerta.angulo', 'Puerta abierta · inclinación (°)'],
  ['puerta.perspectiva', 'Puerta · perspectiva'],
];

const leer = (objeto: unknown, ruta: string) =>
  ruta
    .split('.')
    .reduce<unknown>(
      (o, clave) => (o as Record<string, unknown>)[clave],
      objeto,
    ) as number;

function conValor(m: ManifiestoCasete, ruta: string, valor: number): unknown {
  const copia = structuredClone(m) as unknown as Record<string, unknown>;
  const partes = ruta.split('.');
  let o = copia;
  for (const clave of partes.slice(0, -1))
    o = o[clave] as Record<string, unknown>;
  o[partes.at(-1)!] = valor;
  return copia;
}

const claseBoton =
  'h-11 rounded-md border border-borde bg-superficie px-4 hover:bg-texto/12 aria-pressed:border-accion aria-pressed:text-accion';

export function CalibradorCasete() {
  const [manifiesto, setManifiesto] = useState<ManifiestoCasete>(TEMA_CASETE);
  const [error, setError] = useState<string | null>(null);
  const [cinta, setCinta] = useState(0.3);
  const [aguja, setAguja] = useState(0.5);
  const [cambio, setCambio] = useState(0);
  const [hundida, setHundida] = useState<Tecla | null>('reproducir');
  const [formato, setFormato] = useState<FormatoCasete>('normal');
  const [dosLados, setDosLados] = useState(true);
  const [guias, setGuias] = useState(true);
  const [copiado, setCopiado] = useState(false);
  const pintor = useRef<PintorCasete>(null);
  const geo = useMemo(() => geometriaCasete(manifiesto), [manifiesto]);

  useEffect(() => {
    const base = estadoInstantaneo(
      {
        modo: 'detenido',
        soporteId: 'muestra',
        lado: 0,
        progreso: 0,
        pausadoDesde: null,
        espera: { id: 0, pendiente: false },
        formato,
        duracionLado: DURACION_MUESTRA,
        duracionCinta: DURACION_MUESTRA,
        nivel: null,
      },
      geo,
      0,
    );
    const teclas = { ...base.teclas };
    for (const t of TECLAS) teclas[t] = t === hundida ? 1 : 0;
    pintor.current?.pintar({
      ...base,
      x: cinta,
      contador: cuentaDelContador(cinta, DURACION_MUESTRA, geo.rollos[formato]),
      teclas,
      agujas: [aguja, aguja],
      casete: { ...base.casete, cambio: cambio > 0 ? cambio : null },
    });
  }, [geo, manifiesto, cinta, aguja, cambio, hundida, formato]);

  function cambiar(ruta: string, texto: string) {
    const valor = Number(texto);
    if (!Number.isFinite(valor)) return;
    const resultado = manifiestoCaseteSchema.safeParse(
      conValor(manifiesto, ruta, valor),
    );
    if (resultado.success) {
      setManifiesto(resultado.data);
      setError(null);
    } else {
      setError(resultado.error.issues.map((i) => i.message).join(' '));
    }
  }

  const {
    carretes: c,
    medidores: med,
    contador: cont,
    etiqueta: et,
  } = manifiesto;
  const json = JSON.stringify(manifiesto, null, 2);
  const caja = (b: { x: number; y: number; ancho: number; alto: number }) => ({
    x: b.x,
    y: b.y,
    width: b.ancho,
    height: b.alto,
  });

  return (
    <main className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex flex-col gap-4">
        <h1 className="text-h1">Calibrar casete</h1>
        <p className="text-texto-secundario">
          Ajusta las medidas hasta que las guías coincidan con las capas.
          Medidas en píxeles del lienzo de {manifiesto.lienzo} px. Copia el
          manifiesto en <code>temas/casete/tema.json</code>. Si cambias la caja
          de la puerta, vuelve a recortar las capas con{' '}
          <code>pnpm capas:casete</code>.
        </p>
        <EscenaCasete
          ref={pintor}
          manifiesto={manifiesto}
          casete={{
            titulo: 'Entre ríos',
            artista: 'Artista de ejemplo',
            formato,
            lados: dosLados ? 2 : 1,
          }}
          encima={
            guias && (
              <g fill="none" strokeWidth="1.5">
                <rect {...caja(manifiesto.ventana)} stroke="#B5B0A8" />
                <rect
                  {...caja(manifiesto.puerta)}
                  stroke="#7DD3FC"
                  strokeDasharray="4 4"
                />
                {/* La bisagra de la puerta. */}
                <path
                  d={`M${manifiesto.puerta.x} ${manifiesto.puerta.y + manifiesto.puerta.alto}h${manifiesto.puerta.ancho}`}
                  stroke="#F2B705"
                  strokeWidth="3"
                />
                <rect {...caja(et)} stroke="#FF6B6B" strokeDasharray="6 4" />
                <path
                  d={`M${et.x} ${et.titulo.y}h${et.ancho}M${et.x} ${et.artista.y}h${et.ancho}`}
                  stroke="#FF6B6B"
                  strokeOpacity="0.5"
                />
                {[c.izquierdo, c.derecho].map((p, i) => (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y} r={c.radioEje} stroke="#7DD3FC" />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={c.rollo.eje}
                      stroke="#4ADE80"
                      strokeDasharray="6 4"
                    />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={c.rollo.lleno[formato]}
                      stroke="#4ADE80"
                    />
                    <path
                      d={`M${p.x - 8} ${p.y}h16M${p.x} ${p.y - 8}v16`}
                      stroke="#F2B705"
                      strokeWidth="2"
                    />
                  </g>
                ))}
                {TECLAS.map((t, i) => {
                  const k = cajaDeTecla(manifiesto, i);
                  const h = manifiesto.teclas.huecos[i]!;
                  return (
                    <g key={t}>
                      <rect
                        x={h.x}
                        y={manifiesto.teclas.y}
                        width={h.ancho}
                        height={manifiesto.teclas.alto}
                        stroke="#7DD3FC"
                      />
                      <path
                        d={`M${k.centro} ${manifiesto.teclas.y - 6}v${manifiesto.teclas.alto + 12}`}
                        stroke="#F2B705"
                        strokeOpacity="0.6"
                      />
                    </g>
                  );
                })}
                {[0, 1].map((i) => {
                  const px = med.pivote.x + i * med.separacion;
                  const largo = 100;
                  const rad = (med.angulo * Math.PI) / 180;
                  return (
                    <g key={i}>
                      <path
                        d={`M${px - 12} ${med.pivote.y}h24M${px} ${med.pivote.y - 12}v24`}
                        stroke="#FF5A5F"
                        strokeWidth="2.5"
                      />
                      <path
                        d={`M${px} ${med.pivote.y}l${-largo * Math.sin(rad)} ${-largo * Math.cos(rad)}M${px} ${med.pivote.y}l${largo * Math.sin(rad)} ${-largo * Math.cos(rad)}`}
                        stroke="#FF5A5F"
                        strokeDasharray="4 4"
                      />
                    </g>
                  );
                })}
                <rect {...caja(cont)} stroke="#F2B705" />
                <rect
                  {...caja(manifiesto.recorte)}
                  stroke="#B5B0A8"
                  strokeDasharray="10 6"
                />
              </g>
            )
          }
        />
        <div className="grid gap-3 md:grid-cols-3">
          {(
            [
              ['Cinta en el carrete derecho', cinta, setCinta],
              ['Agujas', aguja, setAguja],
              ['Cambio de casete', cambio, setCambio],
            ] as const
          ).map(([nombre, valor, poner]) => (
            <label key={nombre} className="flex flex-col gap-1">
              <span>
                {nombre}: {Math.round(valor * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={valor}
                onChange={(e) => poner(Number(e.target.value))}
                className="h-11 accent-accion"
              />
            </label>
          ))}
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Tecla hundida"
        >
          {TECLAS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={hundida === t}
              onClick={() => setHundida(hundida === t ? null : t)}
              className={claseBoton}
            >
              {NOMBRES_TECLA[t]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {(['normal', 'corto'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={formato === f}
              onClick={() => setFormato(f)}
              className={claseBoton}
            >
              Casete {f}
            </button>
          ))}
          <label className="inline-flex h-11 items-center gap-2 px-2">
            <input
              type="checkbox"
              checked={dosLados}
              onChange={(e) => setDosLados(e.target.checked)}
              className="size-5"
            />
            Dos lados (auto-reverse)
          </label>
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
        {CAMPOS.map(([ruta, nombre]) => (
          <label key={ruta} className="flex items-center justify-between gap-3">
            <span>{nombre}</span>
            <input
              type="number"
              step={0.5}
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
        <pre className="max-h-80 overflow-auto rounded-md bg-campo p-3 text-leyenda">
          {json}
        </pre>
      </aside>
    </main>
  );
}
