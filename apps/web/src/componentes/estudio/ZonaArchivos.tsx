'use client';

import { useRef, useState, type ReactNode } from 'react';
import type { PropositoMedio } from '@escena/tipos';
import {
  Boton,
  CLASE_BOTON_ICONO,
  IconoCargar,
  IconoCerrar,
  unirClases,
} from '@/componentes/ui';
import { enMegas } from '@/lib/subida';
import { useSubidas, type EnSubida } from './subidas';
import { aceptar } from './SubirArchivo';

/** Elegir archivos o soltarlos encima. El botón hace lo mismo que arrastrar. */
export function ZonaArchivos({
  proposito,
  varios = false,
  alElegir,
  texto,
  ayuda,
}: {
  proposito: PropositoMedio;
  varios?: boolean;
  alElegir: (archivos: File[]) => void;
  texto: string;
  ayuda: ReactNode;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const elegir = (lista: FileList | null) => {
    const archivos = [...(lista ?? [])].slice(0, varios ? 40 : 1);
    if (archivos.length > 0) alElegir(archivos);
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        elegir(e.dataTransfer.files);
      }}
      className={unirClases(
        'flex flex-col items-center gap-4 rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors duration-200',
        encima
          ? 'border-accion bg-accion/10'
          : 'border-accion/50 bg-superficie',
      )}
    >
      <IconoCargar className="size-10 text-accion" />
      <Boton onClick={() => campo.current?.click()}>{texto}</Boton>
      <p className="hidden text-texto-secundario xl:block">
        O arrastra {varios ? 'los archivos' : 'el archivo'} hasta aquí
      </p>
      <div className="text-texto-secundario">{ayuda}</div>
      <input
        ref={campo}
        type="file"
        hidden
        multiple={varios}
        accept={aceptar(proposito)}
        onChange={(e) => {
          elegir(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

const ESTADO: Record<EnSubida['estado'], string> = {
  esperando: 'En espera',
  subiendo: 'Subiendo',
  lista: 'Subido',
  error: 'No se subió',
};

/** Un archivo con su barra de avance. */
export function FilaSubida({ s }: { s: EnSubida }) {
  const { reintentar, quitar } = useSubidas();
  const porcentaje =
    s.tamano > 0 ? Math.floor((s.enviado / s.tamano) * 100) : 0;
  return (
    <li className="flex flex-col gap-2 rounded-md border border-borde bg-superficie p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{s.nombre}</p>
          <p
            className={
              s.estado === 'error'
                ? 'text-error'
                : s.estado === 'lista'
                  ? 'text-exito'
                  : 'text-texto-secundario'
            }
          >
            {s.mensaje ??
              `${enMegas(s.tamano)} · ${ESTADO[s.estado]}${s.estado === 'subiendo' ? ` ${porcentaje} %` : ''}`}
          </p>
        </div>
        {s.estado === 'error' && s.tamano > 0 && s.id && (
          <Boton
            variante="secundario"
            onClick={() => reintentar(s.clave)}
            aria-label={`Reintentar ${s.nombre}`}
          >
            Reintentar
          </Boton>
        )}
        <button
          type="button"
          onClick={() => quitar(s.clave)}
          aria-label={`Quitar ${s.nombre}`}
          className={CLASE_BOTON_ICONO}
        >
          <IconoCerrar />
        </button>
      </div>
      {s.estado !== 'error' && (
        <progress
          value={s.enviado}
          max={s.tamano || 1}
          aria-label={`Subida de ${s.nombre}`}
          className="barra-subida h-1.5 w-full"
        />
      )}
    </li>
  );
}
