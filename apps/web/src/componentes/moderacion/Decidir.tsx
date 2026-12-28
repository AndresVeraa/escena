'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  DURACIONES,
  MOTIVOS_REPORTE,
  NOMBRES_DURACION,
  NOMBRES_MOTIVO,
  resolverCasoSchema,
  sePuedeMarcar,
  sePuedeOcultar,
  type DetalleCaso,
  type ResolverCaso,
} from '@escena/tipos';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { Nota, Panel } from '@/componentes/estudio/partes';
import {
  AreaTexto,
  Boton,
  Casilla,
  Dialogo,
  IconoAlerta,
  IconoBloquear,
  IconoCheck,
  IconoOjoCerrado,
  IconoReloj,
  Selector,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

type Decision = ResolverCaso['decision'];

const OPCIONES: Record<
  Decision,
  { texto: string; efecto: string; hecho: string; Icono: typeof IconoCheck }
> = {
  descartar: {
    texto: 'Descartar',
    efecto: 'No incumple las normas. No se le avisa a nadie.',
    hecho: 'Caso descartado',
    Icono: IconoCheck,
  },
  explicito: {
    texto: 'Marcar como explícito',
    efecto:
      'Sigue publicado, pero solo lo ven personas adultas que lo activaron. No es una sanción.',
    hecho: 'Quedó marcado como explícito',
    Icono: IconoAlerta,
  },
  ocultar: {
    texto: 'Ocultar contenido',
    efecto: 'Nadie más lo ve. No se borra, y se puede devolver si apela.',
    hecho: 'Contenido oculto',
    Icono: IconoOjoCerrado,
  },
  advertir: {
    texto: 'Advertir a la cuenta',
    efecto: 'Recibe un correo. El contenido sigue publicado.',
    hecho: 'Advertencia enviada',
    Icono: IconoReloj,
  },
  suspender: {
    texto: 'Suspender la cuenta',
    efecto:
      'No puede usar Escena y nada suyo se ve mientras dure. No se borra nada.',
    hecho: 'Cuenta suspendida',
    Icono: IconoBloquear,
  },
};

/** Las decisiones sobre un caso abierto. Cada una abre un paso para explicar el porqué. */
export function Decidir({ caso: c }: { caso: DetalleCaso }) {
  const [elegida, setElegida] = useState<Decision | null>(null);
  if (c.estado === 'cerrado') return null;
  if (c.impedimento)
    return (
      <Nota>
        <p>{c.impedimento}</p>
      </Nota>
    );
  const existe = !c.contenido.borrado;
  const posibles = (Object.keys(OPCIONES) as Decision[]).filter((d) => {
    if (d === 'ocultar') return sePuedeOcultar(c.tipo) && existe;
    if (d === 'explicito')
      return sePuedeMarcar(c.tipo) && existe && !c.contenido.explicito;
    if (d === 'advertir') return c.cuenta !== null;
    if (d === 'suspender') return c.cuenta !== null && !c.cuenta.esDelEquipo;
    return true;
  });
  return (
    <Panel titulo="Decidir">
      <ul className="grid gap-3 md:grid-cols-2">
        {posibles.map((d) => {
          const { texto, efecto, Icono } = OPCIONES[d];
          return (
            <li key={d}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setElegida(d)}
                className="flex h-full w-full items-start gap-3 rounded-md border border-borde bg-campo p-4 text-left transition-colors duration-200 hover:bg-texto/12"
              >
                <Icono className="mt-0.5 size-5 shrink-0" />
                <span>
                  <strong className="block font-semibold">{texto}</strong>
                  <span className="text-texto-secundario">{efecto}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {elegida && (
        <Confirmar
          caso={c}
          decision={elegida}
          alCerrar={() => setElegida(null)}
        />
      )}
    </Panel>
  );
}

function Confirmar({
  caso: c,
  decision,
  alCerrar,
}: {
  caso: DetalleCaso;
  decision: Decision;
  alCerrar: () => void;
}) {
  const router = useRouter();
  const { avisar } = useSesion();
  const f = useFormulario();
  const [motivo, setMotivo] = useState<string>(c.motivos[0] ?? '');
  const [explicacion, setExplicacion] = useState('');
  const [duracion, setDuracion] = useState<string>('');
  const [ocultar, setOcultar] = useState(false);
  const [nota, setNota] = useState('');
  const { texto, efecto, hecho } = OPCIONES[decision];
  const conMotivo = decision !== 'descartar';

  async function enviar() {
    const { datos, errores } = validar(resolverCasoSchema, {
      decision,
      nota: nota.trim(),
      ...(conMotivo ? { motivo, explicacion } : {}),
      ...(decision === 'suspender' ? { duracion, ocultar } : {}),
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', `/moderacion/casos/${c.id}`, { cuerpo: datos }),
    );
    if (!r?.ok) return;
    alCerrar();
    avisar(hecho);
    router.refresh();
  }

  return (
    <Dialogo titulo={texto} alCerrar={alCerrar}>
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(enviar)}
        className="flex flex-col gap-5"
      >
        <p className="text-texto-secundario">{efecto}</p>
        {c.contenido.oculto &&
          (decision === 'descartar' ||
            decision === 'advertir' ||
            decision === 'explicito') && (
            <Nota>
              <p>Con esta decisión, el contenido vuelve a ser público.</p>
            </Nota>
          )}
        {conMotivo && (
          <>
            <Selector
              etiqueta="Motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              error={f.errores.motivo}
              opciones={MOTIVOS_REPORTE.filter(
                (m) => m !== 'menores' || c.puedeIndefinida,
              ).map((m) => ({ valor: m, texto: NOMBRES_MOTIVO[m] }))}
            />
            <AreaTexto
              etiqueta="Explicación"
              ayuda="Le llega por correo. Di qué estuvo mal, con respeto y sin nombrar a quien reportó."
              value={explicacion}
              onChange={(e) => setExplicacion(e.target.value)}
              maxLength={1000}
              error={f.errores.explicacion}
            />
          </>
        )}
        {decision === 'suspender' && (
          <>
            <fieldset
              className="flex flex-col"
              aria-describedby={
                f.errores.duracion ? `${f.id}-duracion` : undefined
              }
            >
              <legend className="mb-1 font-semibold">
                ¿Por cuánto tiempo?
              </legend>
              {DURACIONES.filter(
                (d) => d !== 'indefinida' || c.puedeIndefinida,
              ).map((d) => (
                <label
                  key={d}
                  className="flex min-h-11 cursor-pointer items-center gap-3"
                >
                  <input
                    type="radio"
                    name="duracion"
                    checked={duracion === d}
                    onChange={() => setDuracion(d)}
                    className="size-5 accent-accion"
                  />
                  {NOMBRES_DURACION[d]}
                </label>
              ))}
              {f.errores.duracion && (
                <p id={`${f.id}-duracion`} className="text-error">
                  Elige cuánto dura.
                </p>
              )}
            </fieldset>
            {sePuedeOcultar(c.tipo) && !c.contenido.borrado && (
              <Casilla
                checked={ocultar}
                onChange={(e) => setOcultar(e.target.checked)}
              >
                Ocultar también lo reportado. Sigue oculto cuando termine la
                suspensión.
              </Casilla>
            )}
          </>
        )}
        <AreaTexto
          etiqueta="Nota interna (opcional)"
          ayuda="Solo la lee el equipo. Queda en el registro y no se puede borrar: no escribas datos personales."
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={500}
          rows={2}
          error={f.errores.nota}
        />
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton type="submit" aria-disabled={f.enviando}>
          {f.enviando ? 'Guardando…' : texto}
        </Boton>
      </form>
    </Dialogo>
  );
}
