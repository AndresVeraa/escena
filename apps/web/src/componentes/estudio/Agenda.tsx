'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  agendaSchema,
  editarFechaSchema,
  fechaAgendaSchema,
  NOMBRES_EVENTO,
  nuevaFechaSchema,
  type Agenda as DatosAgenda,
  type FechaAgenda,
  type SolicitudFecha,
} from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { Reportar } from '@/componentes/social/Reportar';
import {
  AreaTexto,
  Boton,
  Campo,
  CLASE_BOTON_ICONO,
  CLASE_ENLACE_SUAVE,
  Dialogo,
  IconoAtras,
  IconoBandera,
  IconoBasura,
  IconoCheck,
  IconoCorreo,
  IconoLapiz,
  IconoMas,
  IconoReloj,
  Interruptor,
  unirClases,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { mesDe, mesEnPalabras, moverMes, semanasDe } from '@/lib/calendario';
import { deColombia, enColombia, fechaLarga, hora } from '@/lib/fechas';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { Nota, PaginaEstudio, Panel } from './partes';

const DIAS = [
  ['L', 'lunes'],
  ['M', 'martes'],
  ['X', 'miércoles'],
  ['J', 'jueves'],
  ['V', 'viernes'],
  ['S', 'sábado'],
  ['D', 'domingo'],
] as const;

export function Agenda({
  inicial,
  hoy,
}: {
  inicial: DatosAgenda;
  hoy: string;
}) {
  const [agenda, setAgenda] = useState(inicial);
  const [mes, setMes] = useState(mesDe(hoy));
  const [dia, setDia] = useState<string | null>(null);
  const [editando, setEditando] = useState<FechaAgenda | 'nueva' | null>(null);
  const porDia = new Map<string, FechaAgenda[]>();
  for (const f of agenda.fechas) {
    const d = deColombia(f.fecha).dia;
    porDia.set(d, [...(porDia.get(d) ?? []), f]);
  }
  /** Pone una fecha nueva o cambiada en su lugar; sin ella, la quita. */
  const ponerFecha = (id: string, f: FechaAgenda | null) =>
    setAgenda((a) => ({
      ...a,
      fechas: [...a.fechas.filter((x) => x.id !== id), ...(f ? [f] : [])],
    }));
  const vistas = agenda.fechas
    .filter((f) => {
      const d = deColombia(f.fecha).dia;
      return dia ? d === dia : mesDe(d) === mes;
    })
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));
  const pendientes = agenda.solicitudes.filter((s) => s.estado === 'pendiente');
  const respondidas = agenda.solicitudes.filter(
    (s) => s.estado !== 'pendiente',
  );

  return (
    <PaginaEstudio
      titulo="Agenda"
      acciones={
        <Boton icono={<IconoMas />} onClick={() => setEditando('nueva')}>
          Agregar fecha
        </Boton>
      }
    >
      {!agenda.recibeFechas && (
        <Nota>
          <p>
            No estás recibiendo solicitudes de fecha. Actívalas en{' '}
            <Link
              href="/estudio/perfil"
              className="underline underline-offset-4"
            >
              Editar perfil
            </Link>{' '}
            para que te contraten desde tu perfil.
          </p>
        </Nota>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel>
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Mes anterior"
                onClick={() => {
                  setMes(moverMes(mes, -1));
                  setDia(null);
                }}
                className={CLASE_BOTON_ICONO}
              >
                <IconoAtras />
              </button>
              <h2 aria-live="polite" className="text-h3 first-letter:uppercase">
                {mesEnPalabras(mes)}
              </h2>
              <button
                type="button"
                aria-label="Mes siguiente"
                onClick={() => {
                  setMes(moverMes(mes, 1));
                  setDia(null);
                }}
                className={CLASE_BOTON_ICONO}
              >
                <IconoAtras className="size-5 rotate-180" />
              </button>
            </div>
            <table className="w-full table-fixed text-center">
              <caption className="sr-only">
                Fechas de {mesEnPalabras(mes)}
              </caption>
              <thead>
                <tr>
                  {DIAS.map(([letra, nombre]) => (
                    <th
                      key={nombre}
                      scope="col"
                      abbr={nombre}
                      className="pb-2 font-semibold text-texto-secundario"
                    >
                      {letra}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {semanasDe(mes).map((semana, i) => (
                  <tr key={i}>
                    {semana.map((d, j) => {
                      const suyas = d ? (porDia.get(d) ?? []) : [];
                      return (
                        <td key={d ?? j} className="p-0.5">
                          {d &&
                            (suyas.length > 0 ? (
                              <button
                                type="button"
                                aria-pressed={dia === d}
                                aria-label={`${Number(d.slice(8))} de ${mesEnPalabras(mes).split(' ')[0]}, ${suyas.length} ${suyas.length === 1 ? 'fecha' : 'fechas'}: ${suyas.map((f) => f.lugar).join(', ')}`}
                                onClick={() => setDia(dia === d ? null : d)}
                                className="flex min-h-12 w-full flex-col items-center justify-center rounded-sm border border-accion/70 bg-accion/10 font-bold aria-pressed:bg-accion aria-pressed:text-sobre-accion"
                              >
                                {Number(d.slice(8))}
                                <span
                                  aria-hidden="true"
                                  className="size-1.5 rounded-full bg-current"
                                />
                              </button>
                            ) : (
                              <span
                                className={unirClases(
                                  'flex min-h-12 items-center justify-center rounded-sm',
                                  d === hoy
                                    ? 'border border-borde font-semibold'
                                    : 'text-texto-secundario',
                                )}
                              >
                                {Number(d.slice(8))}
                                {d === hoy && (
                                  <span className="sr-only"> (hoy)</span>
                                )}
                              </span>
                            ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <section aria-label="Fechas" className="flex flex-col gap-3">
            {vistas.length === 0 ? (
              <p className="text-texto-secundario">
                No tienes fechas en {mesEnPalabras(mes)}.
              </p>
            ) : (
              vistas.map((f) => (
                <FilaFecha
                  key={f.id}
                  fecha={f}
                  alCambiar={(nueva) => ponerFecha(f.id, nueva)}
                  alEditar={() => setEditando(f)}
                />
              ))
            )}
          </section>
        </div>

        <section
          aria-labelledby="titulo-solicitudes"
          className="flex min-w-0 flex-col gap-4"
        >
          <h2 id="titulo-solicitudes" className="text-h3">
            Solicitudes{pendientes.length > 0 && ` (${pendientes.length})`}
          </h2>
          {pendientes.length === 0 && (
            <Vacio titulo="No hay solicitudes por responder.">
              <p className="text-texto-secundario">
                Cuando alguien quiera contratarte, llega aquí y a tu correo.
              </p>
            </Vacio>
          )}
          {pendientes.map((s) => (
            <Solicitud
              key={s.id}
              s={s}
              alCambiar={(a) => {
                setAgenda(a);
                // El calendario va al mes de esa fecha, para que se vea dónde quedó.
                setMes(mesDe(deColombia(s.fecha).dia));
                setDia(null);
              }}
            />
          ))}
          {respondidas.length > 0 && (
            <details className="rounded-lg border border-borde bg-superficie p-4">
              <summary className="min-h-11 cursor-pointer content-center font-semibold">
                Respondidas ({respondidas.length})
              </summary>
              <ul className="flex flex-col divide-y divide-borde">
                {respondidas.map((s) => (
                  <li key={s.id} className="py-3">
                    <p className="font-semibold">
                      {s.lugar}, {s.ciudad}
                    </p>
                    <p className="text-texto-secundario">
                      {fechaLarga(s.fecha)} ·{' '}
                      {s.estado === 'aceptada' ? 'Aceptada' : 'Rechazada'} ·{' '}
                      {s.de}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
      {editando && (
        <EditarFechaAgenda
          fecha={editando === 'nueva' ? null : editando}
          alCambiar={(id, f) => {
            ponerFecha(id, f);
            setEditando(null);
          }}
          alCerrar={() => setEditando(null)}
        />
      )}
    </PaginaEstudio>
  );
}

function FilaFecha({
  fecha: f,
  alCambiar,
  alEditar,
}: {
  fecha: FechaAgenda;
  alCambiar: (f: FechaAgenda) => void;
  alEditar: () => void;
}) {
  const { avisar } = useSesion();
  async function confirmar() {
    const r = await llamarApi('PATCH', `/estudio/agenda/fechas/${f.id}`, {
      cuerpo: { confirmada: true },
      esquema: fechaAgendaSchema,
    });
    if (!r.ok) return avisar(r.mensaje);
    alCambiar(r.datos);
    avisar('Fecha publicada en tu perfil');
  }
  return (
    <article className="flex flex-wrap items-center gap-3 rounded-lg border border-borde bg-superficie p-4">
      <div className="min-w-0 flex-1 basis-56">
        <h3 className="font-sans text-cuerpo font-semibold tracking-normal">
          {f.lugar}, {f.ciudad}
        </h3>
        <p className="text-texto-secundario first-letter:uppercase">
          {fechaLarga(f.fecha)} · {hora(f.fecha)}
        </p>
        {f.nota && <p className="break-words">{f.nota}</p>}
        <p
          className={unirClases(
            'inline-flex items-center gap-1.5 font-semibold',
            f.confirmada && 'text-exito',
          )}
        >
          {f.confirmada ? (
            <>
              <IconoCheck className="size-4" /> Confirmada, se ve en tu perfil
            </>
          ) : (
            <>
              <IconoReloj className="size-4" /> Por confirmar, solo la ves tú
            </>
          )}
        </p>
      </div>
      {!f.confirmada && (
        <Boton variante="secundario" onClick={() => void confirmar()}>
          Confirmar
        </Boton>
      )}
      <button
        type="button"
        aria-label={`Editar fecha en ${f.lugar}`}
        onClick={alEditar}
        className={CLASE_BOTON_ICONO}
      >
        <IconoLapiz />
      </button>
    </article>
  );
}

function Solicitud({
  s,
  alCambiar,
}: {
  s: SolicitudFecha;
  alCambiar: (a: DatosAgenda) => void;
}) {
  const { avisar } = useSesion();
  const [ocupado, setOcupado] = useState(false);
  const [reportando, setReportando] = useState(false);
  async function responder(acepta: boolean) {
    if (ocupado) return;
    setOcupado(true);
    const r = await llamarApi(
      'POST',
      `/estudio/agenda/solicitudes/${s.id}/respuesta`,
      { cuerpo: { acepta }, esquema: agendaSchema },
    );
    setOcupado(false);
    if (!r.ok) return avisar(r.mensaje);
    alCambiar(r.datos);
    avisar(
      acepta
        ? 'Aceptada. Quedó en tu calendario por confirmar'
        : 'Solicitud rechazada',
    );
  }
  return (
    <article
      aria-label={`Solicitud de ${s.de}`}
      className="flex flex-col gap-3 rounded-lg border border-borde bg-superficie p-4"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-h3 break-words">{s.lugar}</h3>
          <p className="text-texto-secundario">
            {NOMBRES_EVENTO[s.tipo]} · {s.ciudad}
          </p>
        </div>
        <button
          type="button"
          aria-label={`Reportar solicitud de ${s.de}`}
          onClick={() => setReportando(true)}
          className={`text-texto-secundario ${CLASE_BOTON_ICONO}`}
        >
          <IconoBandera />
        </button>
      </div>
      <p className="font-semibold first-letter:uppercase">
        {fechaLarga(s.fecha)} · {hora(s.fecha)}
      </p>
      <p className="break-words whitespace-pre-line">{s.mensaje}</p>
      <p className="break-words text-texto-secundario">
        De {s.de} · {s.correo}
      </p>
      <div className="flex flex-wrap gap-3">
        <Boton
          icono={<IconoCheck />}
          className="h-12"
          aria-disabled={ocupado}
          onClick={() => void responder(true)}
        >
          Aceptar
        </Boton>
        <a
          href={`mailto:${s.correo}?subject=${encodeURIComponent(`Tu solicitud de fecha: ${s.lugar}`)}`}
          className={CLASE_ENLACE_SUAVE}
        >
          <IconoCorreo />
          Responder por correo
        </a>
        <Boton
          variante="suave"
          aria-disabled={ocupado}
          onClick={() => void responder(false)}
        >
          Rechazar
        </Boton>
      </div>
      <p className="text-texto-secundario">
        Aceptar no es un contrato: la fecha queda «por confirmar» y le avisamos
        por correo. Se publica cuando tú la confirmes.
      </p>
      {reportando && (
        <Reportar
          objeto={{ tipo: 'solicitud-fecha', id: s.id }}
          alCerrar={() => setReportando(false)}
        />
      )}
    </article>
  );
}

function EditarFechaAgenda({
  fecha,
  alCambiar,
  alCerrar,
}: {
  fecha: FechaAgenda | null;
  alCambiar: (id: string, f: FechaAgenda | null) => void;
  alCerrar: () => void;
}) {
  const f = useFormulario();
  const { avisar } = useSesion();
  const puesta = fecha ? deColombia(fecha.fecha) : null;
  const [v, setV] = useState({
    dia: puesta?.dia ?? '',
    hora: puesta?.hora ?? '20:00',
    lugar: fecha?.lugar ?? '',
    ciudad: fecha?.ciudad ?? 'Cúcuta',
    boletasUrl: fecha?.boletasUrl ?? '',
    nota: fecha?.nota ?? '',
    confirmada: fecha?.confirmada ?? false,
  });
  const [borrando, setBorrando] = useState(false);
  const poner = (c: Partial<typeof v>) => setV({ ...v, ...c });
  const ruta = '/estudio/agenda/fechas';

  async function guardar() {
    const { datos, errores } = validar(
      fecha ? editarFechaSchema : nuevaFechaSchema,
      {
        fecha: enColombia(v.dia, v.hora) ?? '',
        lugar: v.lugar,
        ciudad: v.ciudad,
        boletasUrl: v.boletasUrl.trim() || null,
        nota: v.nota,
        confirmada: v.confirmada,
      },
    );
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi(
        fecha ? 'PATCH' : 'POST',
        fecha ? `${ruta}/${fecha.id}` : ruta,
        {
          cuerpo: datos,
          esquema: fechaAgendaSchema,
        },
      ),
    );
    if (r?.ok) {
      avisar('Fecha guardada');
      alCambiar(r.datos.id, r.datos);
    }
  }
  async function borrar() {
    if (!fecha) return;
    if (!borrando) return setBorrando(true);
    const r = await f.enviar(() => llamarApi('DELETE', `${ruta}/${fecha.id}`));
    if (r?.ok) {
      avisar('Fecha eliminada');
      alCambiar(fecha.id, null);
    }
  }

  return (
    <Dialogo
      titulo={fecha ? 'Editar fecha' : 'Agregar fecha'}
      alCerrar={alCerrar}
    >
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(guardar)}
        className="flex flex-col gap-5"
      >
        <div className="grid grid-cols-2 items-start gap-3">
          <Campo
            etiqueta="Día"
            type="date"
            value={v.dia}
            onChange={(e) => poner({ dia: e.target.value })}
            error={f.errores.fecha}
          />
          <Campo
            etiqueta="Hora"
            type="time"
            value={v.hora}
            onChange={(e) => poner({ hora: e.target.value })}
          />
        </div>
        <Campo
          etiqueta="Lugar"
          maxLength={120}
          value={v.lugar}
          onChange={(e) => poner({ lugar: e.target.value })}
          error={f.errores.lugar}
        />
        <Campo
          etiqueta="Ciudad"
          maxLength={80}
          value={v.ciudad}
          onChange={(e) => poner({ ciudad: e.target.value })}
          error={f.errores.ciudad}
        />
        <Campo
          etiqueta="Enlace de boletas (opcional)"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={500}
          value={v.boletasUrl}
          onChange={(e) => poner({ boletasUrl: e.target.value })}
          error={f.errores.boletasUrl}
        />
        <AreaTexto
          etiqueta="Nota privada (opcional)"
          ayuda="Solo la ves tú."
          rows={2}
          maxLength={1000}
          value={v.nota}
          onChange={(e) => poner({ nota: e.target.value })}
          error={f.errores.nota}
        />
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p id="fecha-confirmada" className="font-semibold">
              Confirmada
            </p>
            <p id="fecha-confirmada-ayuda" className="text-texto-secundario">
              Se publica en tu perfil y les avisa a tus seguidores.
            </p>
          </div>
          <Interruptor
            activo={v.confirmada}
            alCambiar={(confirmada) => poner({ confirmada })}
            etiquetadoPor="fecha-confirmada"
            descritoPor="fecha-confirmada-ayuda"
          />
        </div>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton type="submit" aria-disabled={f.enviando}>
          {f.enviando ? 'Guardando…' : 'Guardar'}
        </Boton>
        {fecha && (
          <Boton
            variante="suave"
            icono={<IconoBasura />}
            onClick={() => void borrar()}
          >
            {borrando ? 'Sí, eliminar la fecha' : 'Eliminar fecha'}
          </Boton>
        )}
      </form>
    </Dialogo>
  );
}
