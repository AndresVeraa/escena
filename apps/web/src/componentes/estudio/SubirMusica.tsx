'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { lanzamientoEstudioSchema } from '@escena/tipos';
import { Boton } from '@/componentes/ui';
import { Aviso } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { FilaSubida, ZonaArchivos } from './ZonaArchivos';
import { useSubidas } from './subidas';

/** Paso 1: elegir los archivos. Con el permiso de cada uno ya se puede seguir al paso 2. */
export function SubirMusica() {
  const router = useRouter();
  const { subidas, agregar } = useSubidas();
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Las que ya entraron a un lanzamiento se ven en él, no aquí.
  const [usados, setUsados] = useState<string[]>([]);
  const mias = subidas.filter(
    (s) => s.proposito === 'cancion' && !usados.includes(s.clave),
  );
  const buenas = mias.filter((s) => s.id && s.estado !== 'error');
  const sinPermiso = mias.some((s) => !s.id && s.estado !== 'error');

  async function seguir() {
    if (creando || buenas.length === 0 || sinPermiso) return;
    setCreando(true);
    setError(null);
    const r = await llamarApi('POST', '/estudio/lanzamientos', {
      cuerpo: { medios: buenas.map((s) => s.id) },
      esquema: lanzamientoEstudioSchema,
    });
    setCreando(false);
    if (!r.ok) return setError(r.mensaje);
    setUsados((u) => [...u, ...buenas.map((s) => s.clave)]);
    router.push(`/estudio/musica/${r.datos.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <ZonaArchivos
        proposito="cancion"
        varios
        texto="Elige uno o varios archivos"
        alElegir={(a) => agregar(a, 'cancion')}
        ayuda={
          <p>
            WAV, FLAC, AIFF, MP3 o M4A, hasta 200 MB cada uno. Con WAV o FLAC
            también se podrá oír sin pérdida.
          </p>
        }
      />
      {mias.length > 0 && (
        <section aria-label="Archivos" className="flex flex-col gap-4">
          <ul className="flex flex-col gap-3">
            {mias.map((s) => (
              <FilaSubida key={s.clave} s={s} />
            ))}
          </ul>
          <p className="text-texto-secundario">
            La subida ya empezó. Puedes seguir y completar los datos mientras
            termina; solo no cierres esta pestaña.
          </p>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton
            onClick={() => void seguir()}
            aria-disabled={creando || buenas.length === 0 || sinPermiso}
            className="md:self-start"
          >
            {creando ? 'Un momento…' : 'Siguiente: completar datos'}
          </Boton>
        </section>
      )}
    </div>
  );
}
