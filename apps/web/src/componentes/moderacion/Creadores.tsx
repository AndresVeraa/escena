'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  codigoCreadoSchema,
  nuevoCodigoSchema,
  NOMBRES_PLATAFORMAS,
  NOMBRES_ROL_CREADOR,
  resolverVerificacionSchema,
  type CodigoFundador,
  type PorVerificar,
} from '@escena/tipos';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { MuestraAudio } from '@/componentes/estudio/MuestraAudio';
import { Panel } from '@/componentes/estudio/partes';
import {
  AreaTexto,
  Avatar,
  Boton,
  Campo,
  Dialogo,
  IconoCheck,
  IconoExterno,
  IconoLapiz,
  IconoMas,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { fechaCorta, haceCuanto } from '@/lib/fechas';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

export function SolicitudDeCreador({ creador: c }: { creador: PorVerificar }) {
  const router = useRouter();
  const { avisar } = useSesion();
  const f = useFormulario();
  const [pidiendo, setPidiendo] = useState(false);
  const [explicacion, setExplicacion] = useState('');

  async function resolver(aprueba: boolean) {
    const { datos, errores } = validar(
      resolverVerificacionSchema,
      aprueba ? { aprueba } : { aprueba, explicacion },
    );
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', `/moderacion/creadores/${c.id}`, { cuerpo: datos }),
    );
    if (!r?.ok) return;
    avisar(aprueba ? `${c.nombre} ya es público` : 'Le pedimos los cambios');
    router.refresh();
  }

  return (
    <Panel>
      <div className="flex items-center gap-4">
        <Avatar nombre={c.nombre} fotoUrl={c.fotoUrl} />
        <div className="min-w-0">
          <h3 className="text-h3 break-words">{c.nombre}</h3>
          <p className="break-words text-texto-secundario">
            escena.co/{c.slug} · @{c.usuario} · {haceCuanto(c.creado)}
          </p>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-3 md:grid-cols-2">
        {[
          ['Qué hace', c.roles.map((r) => NOMBRES_ROL_CREADOR[r]).join(' · ')],
          ['Dónde', c.ciudad],
          ['Géneros', c.generos.join(' · ')],
          [
            'Independiente y dueño de su música',
            c.confirmo
              ? `Lo confirmó el ${fechaCorta(c.confirmo)}`
              : 'No consta',
          ],
        ].map(([que, valor]) => (
          <div key={que}>
            <dt className="text-texto-secundario">{que}</dt>
            <dd className="font-semibold break-words">
              {valor || 'Sin llenar'}
            </dd>
          </div>
        ))}
      </dl>
      {c.biografia && (
        <p className="break-words whitespace-pre-wrap">{c.biografia}</p>
      )}
      <div>
        <h4 className="font-semibold">Sus enlaces</h4>
        {c.enlaces.length === 0 ? (
          <p className="text-texto-secundario">No puso ninguno.</p>
        ) : (
          <ul className="flex flex-wrap gap-x-5">
            {c.enlaces.map((e) => (
              <li key={e.url}>
                <a
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"
                >
                  {NOMBRES_PLATAFORMAS[e.plataforma]}
                  <IconoExterno />
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <h4 className="font-semibold">Su música</h4>
        {c.canciones.length === 0 && (
          <p className="text-texto-secundario">Todavía no ha subido nada.</p>
        )}
        {c.canciones.map((x) => (
          <div key={x.url}>
            <p className="break-words">{x.titulo}</p>
            <MuestraAudio url={x.url} nombre={x.titulo} duracion={x.segundos} />
          </div>
        ))}
      </div>
      {f.errorGeneral && !pidiendo && (
        <Aviso tipo="error">{f.errorGeneral}</Aviso>
      )}
      <div className="flex flex-wrap gap-3">
        <Boton
          variante="secundario"
          icono={<IconoCheck />}
          aria-disabled={f.enviando}
          onClick={() => void resolver(true)}
        >
          Verificar y publicar
          <span className="sr-only"> a {c.nombre}</span>
        </Boton>
        <Boton
          variante="suave"
          icono={<IconoLapiz />}
          onClick={() => setPidiendo(true)}
        >
          Pedir cambios
          <span className="sr-only"> a {c.nombre}</span>
        </Boton>
      </div>
      {pidiendo && (
        <Dialogo
          titulo={`Pedir cambios a ${c.nombre}`}
          alCerrar={() => setPidiendo(false)}
        >
          <form
            method="post"
            data-formulario={f.id}
            noValidate
            onSubmit={alEnviar(() => resolver(false))}
            className="flex flex-col gap-5"
          >
            <AreaTexto
              etiqueta="Qué falta o qué está mal"
              ayuda="Le llega por correo. Cuando lo corrija, puede pedir otra revisión."
              value={explicacion}
              onChange={(e) => setExplicacion(e.target.value)}
              maxLength={1000}
              error={f.errores.explicacion}
            />
            {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
            <Boton type="submit" aria-disabled={f.enviando}>
              {f.enviando ? 'Enviando…' : 'Enviar'}
            </Boton>
          </form>
        </Dialogo>
      )}
    </Panel>
  );
}

export function Codigos({
  codigos,
  ahora,
}: {
  codigos: CodigoFundador[];
  ahora: number;
}) {
  const router = useRouter();
  const f = useFormulario();
  const [nota, setNota] = useState('');
  const [nuevo, setNuevo] = useState<string | null>(null);

  async function crear() {
    const { datos, errores } = validar(nuevoCodigoSchema, { nota });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/moderacion/codigos', {
        cuerpo: datos,
        esquema: codigoCreadoSchema,
      }),
    );
    if (!r?.ok) return;
    setNuevo(r.datos.codigo);
    setNota('');
    router.refresh();
  }

  return (
    <Panel
      titulo="Códigos de fundador"
      detalle="Quien se registra con uno queda verificado de inmediato. Sirven una vez y vencen a los 60 días."
    >
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(crear)}
        className="flex flex-wrap items-end gap-3"
      >
        <Campo
          etiqueta="Para quién es"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={80}
          error={f.errores.nota}
          className="min-w-0 flex-1 basis-60"
        />
        <Boton
          type="submit"
          variante="secundario"
          icono={<IconoMas />}
          aria-disabled={f.enviando}
        >
          Crear código
        </Boton>
      </form>
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      {nuevo && (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-md border border-accion/60 bg-accion/10 p-4"
        >
          <p>Cópialo ahora: no se vuelve a mostrar.</p>
          <p className="font-display text-h3 break-all select-all">{nuevo}</p>
        </div>
      )}
      {codigos.length > 0 && (
        <ul className="divide-y divide-borde">
          {codigos.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap justify-between gap-x-4 py-3"
            >
              <span className="font-semibold break-words">
                {c.nota || 'Sin nota'}
              </span>
              <span className="text-texto-secundario">
                {c.usadoEn
                  ? `Usado el ${fechaCorta(c.usadoEn)}${c.usadoPor ? ` por @${c.usadoPor}` : ''}`
                  : Date.parse(c.venceEn) < ahora
                    ? 'Vencido'
                    : c.reservadoPor
                      ? `@${c.reservadoPor} creó su cuenta; falta su perfil`
                      : `Vence el ${fechaCorta(c.venceEn)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
