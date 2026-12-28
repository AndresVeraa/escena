'use client';

import { useState } from 'react';
import {
  CIUDADES,
  NOMBRES_EVENTO,
  nuevaSolicitudFechaSchema,
  TIPOS_EVENTO,
} from '@escena/tipos';
import {
  AreaTexto,
  Boton,
  Campo,
  Casilla,
  Dialogo,
  IconoCalendario,
  Selector,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { enColombia } from '@/lib/fechas';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

/** Contratar a alguien: llega a su Agenda y a su correo. No es un chat. */
export function SolicitarFecha({
  artista,
}: {
  artista: { id: string; nombre: string };
}) {
  const { exigirCuenta, cuenta, avisar } = useSesion();
  const f = useFormulario();
  const [abierto, setAbierto] = useState(false);
  const [v, setV] = useState({
    dia: '',
    hora: '20:00',
    lugar: '',
    ciudad: '',
    tipo: '',
    mensaje: '',
    acepta: false,
  });
  const poner = (c: Partial<typeof v>) => setV({ ...v, ...c });
  // Los menores no contratan: la API tampoco lo permite.
  if (cuenta?.esMenor) return null;

  async function enviar() {
    const { datos, errores } = validar(nuevaSolicitudFechaSchema, {
      artistaId: artista.id,
      tipo: v.tipo,
      fecha: enColombia(v.dia, v.hora) ?? '',
      lugar: v.lugar,
      ciudad: v.ciudad,
      mensaje: v.mensaje,
      acepta: v.acepta,
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/solicitudes-fecha', { cuerpo: datos }),
    );
    if (r?.ok) {
      setAbierto(false);
      avisar(`Enviada. ${artista.nombre} te responderá por correo`);
    }
  }

  return (
    <>
      <Boton
        variante="suave"
        icono={<IconoCalendario />}
        onClick={() => exigirCuenta() && setAbierto(true)}
      >
        Solicitar fecha
      </Boton>
      {abierto && (
        <Dialogo
          titulo={`Solicitar fecha a ${artista.nombre}`}
          alCerrar={() => setAbierto(false)}
        >
          <form
            method="post"
            data-formulario={f.id}
            noValidate
            onSubmit={alEnviar(enviar)}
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
            <Selector
              etiqueta="Tipo de evento"
              opciones={TIPOS_EVENTO.map((t) => ({
                valor: t,
                texto: NOMBRES_EVENTO[t],
              }))}
              value={v.tipo}
              onChange={(e) => poner({ tipo: e.target.value })}
              error={f.errores.tipo}
            />
            <Campo
              etiqueta="Lugar"
              maxLength={120}
              value={v.lugar}
              onChange={(e) => poner({ lugar: e.target.value })}
              error={f.errores.lugar}
            />
            <Selector
              etiqueta="Ciudad"
              opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))}
              value={v.ciudad}
              onChange={(e) => poner({ ciudad: e.target.value })}
              error={f.errores.ciudad}
            />
            <AreaTexto
              etiqueta="Cuéntale de tu evento"
              rows={4}
              maxLength={1000}
              value={v.mensaje}
              onChange={(e) => poner({ mensaje: e.target.value })}
              error={f.errores.mensaje}
            />
            <Casilla
              checked={v.acepta}
              onChange={(e) => poner({ acepta: e.target.checked })}
              error={f.errores.acepta}
            >
              Acepto que {artista.nombre} reciba mi nombre de usuario y mi
              correo para responderme.
            </Casilla>
            {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
            <Boton type="submit" aria-disabled={f.enviando}>
              {f.enviando ? 'Enviando…' : 'Enviar solicitud'}
            </Boton>
          </form>
        </Dialogo>
      )}
    </>
  );
}
