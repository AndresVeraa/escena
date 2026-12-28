import type { Metadata } from 'next';
import Link from 'next/link';
import { inicioEstudioSchema, type Pendiente } from '@escena/tipos';
import { Cifras } from '@/componentes/estudio/Cifras';
import { PedirRevision } from '@/componentes/estudio/PedirRevision';
import { Nota, PaginaEstudio, Panel } from '@/componentes/estudio/partes';
import {
  CLASE_ENLACE_PRINCIPAL,
  CLASE_ENLACE_SUAVE,
  IconoCalendario,
  IconoCargar,
  IconoLapiz,
  IconoMensaje,
  IconoPersona,
} from '@/componentes/ui';
import { leerSesion, pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Inicio del estudio' };

const ICONOS: Record<Pendiente['tipo'], typeof IconoLapiz> = {
  credito: IconoPersona,
  fecha: IconoCalendario,
  mensajes: IconoMensaje,
  borrador: IconoLapiz,
  perfil: IconoPersona,
};

export default async function InicioEstudio() {
  const [{ estudio }, inicio] = await Promise.all([
    leerSesion(),
    pedirApi('/estudio/inicio', inicioEstudioSchema),
  ]);
  if (!estudio || !inicio) throw new Error('El estudio no respondió');
  return (
    <PaginaEstudio
      titulo={`Hola, ${estudio.nombre}`}
      acciones={
        <>
          <Link href="/estudio/publicar" className={CLASE_ENLACE_SUAVE}>
            <IconoLapiz />
            Crear publicación
          </Link>
          <Link href="/estudio/subir" className={CLASE_ENLACE_PRINCIPAL}>
            <IconoCargar />
            Subir música
          </Link>
        </>
      }
    >
      {estudio.retirado && (
        <Nota>
          <p>
            Moderación retiró tu perfil: solo lo ves tú. El motivo está en el
            correo que te enviamos, con el enlace para apelar.
          </p>
        </Nota>
      )}
      {estudio.verificacion !== 'verificado' && (
        <Nota>
          <p>
            {estudio.verificacion === 'rechazado'
              ? 'Tu perfil necesita cambios antes de publicarse. Te escribimos al correo qué falta.'
              : 'Estamos revisando tu perfil. Puedes preparar todo desde ya: nadie más lo ve hasta que quede verificado. Te avisamos por correo.'}
          </p>
          {estudio.verificacion === 'rechazado' && <PedirRevision />}
        </Nota>
      )}
      <section aria-labelledby="titulo-semana" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-semana" className="text-h3">
            Tu semana
          </h2>
          <Link
            href="/estudio/estadisticas"
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            Ver estadísticas
          </Link>
        </div>
        <Cifras
          resumen={inicio.semana}
          conCambio
          textoAnterior="que la semana anterior"
        />
      </section>
      <Panel titulo="Pendientes">
        {inicio.pendientes.length === 0 ? (
          <p className="text-texto-secundario">Estás al día.</p>
        ) : (
          <ul className="divide-y divide-borde">
            {inicio.pendientes.map((p) => {
              const Icono = ICONOS[p.tipo];
              return (
                <li
                  key={`${p.ruta}-${p.titulo}`}
                  className="flex flex-wrap items-center gap-3 py-3"
                >
                  <Icono className="size-5 shrink-0" />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="font-semibold">{p.titulo}</p>
                    <p className="break-words text-texto-secundario">
                      {p.detalle}
                    </p>
                  </div>
                  <Link href={p.ruta} className={CLASE_ENLACE_SUAVE}>
                    {p.accion}
                    <span className="sr-only">: {p.titulo}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </PaginaEstudio>
  );
}
