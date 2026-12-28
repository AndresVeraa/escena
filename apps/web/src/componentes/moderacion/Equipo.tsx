'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  nombrarSchema,
  soloContrasenaSchema,
  type Miembro,
} from '@escena/tipos';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { Panel } from '@/componentes/estudio/partes';
import {
  Boton,
  Campo,
  CampoContrasena,
  Dialogo,
  IconoMas,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

export function Equipo({ miembros }: { miembros: Miembro[] }) {
  const [abierto, setAbierto] = useState<Miembro | 'nuevo' | null>(null);
  return (
    <Panel
      titulo="Quiénes moderan"
      accion={
        <Boton
          variante="secundario"
          icono={<IconoMas />}
          onClick={() => setAbierto('nuevo')}
        >
          Agregar a alguien
        </Boton>
      }
    >
      <ul className="divide-y divide-borde">
        {miembros.map((m) => (
          <li
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            <p>
              <strong className="font-semibold">
                @{m.nombreUsuario}
                {m.soyYo && ' (tú)'}
              </strong>
              <span className="block text-texto-secundario">
                {m.rol === 'administrador' ? 'Administración' : 'Moderación'} ·{' '}
                {m.dosPasos
                  ? 'Con verificación en dos pasos'
                  : 'Le falta activar los dos pasos: todavía no puede entrar al panel'}
              </span>
            </p>
            {m.rol === 'moderador' && (
              <Boton variante="suave" onClick={() => setAbierto(m)}>
                Quitar permiso
                <span className="sr-only"> a {m.nombreUsuario}</span>
              </Boton>
            )}
          </li>
        ))}
      </ul>
      {abierto && (
        <Cambiar
          miembro={abierto === 'nuevo' ? null : abierto}
          alCerrar={() => setAbierto(null)}
        />
      )}
    </Panel>
  );
}

function Cambiar({
  miembro,
  alCerrar,
}: {
  miembro: Miembro | null;
  alCerrar: () => void;
}) {
  const router = useRouter();
  const { avisar } = useSesion();
  const f = useFormulario();
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');

  async function enviar() {
    const { datos, errores } = miembro
      ? validar(soloContrasenaSchema, { contrasena })
      : validar(nombrarSchema, { nombreUsuario, contrasena });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      miembro
        ? llamarApi('DELETE', `/moderacion/equipo/${miembro.id}`, {
            cuerpo: datos,
          })
        : llamarApi('POST', '/moderacion/equipo', { cuerpo: datos }),
    );
    if (!r?.ok) return;
    alCerrar();
    avisar(miembro ? 'Ya no puede moderar' : 'Listo. Le avisamos por correo.');
    router.refresh();
  }

  return (
    <Dialogo
      titulo={
        miembro
          ? `Quitar permiso a ${miembro.nombreUsuario}`
          : 'Agregar a alguien'
      }
      alCerrar={alCerrar}
    >
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(enviar)}
        className="flex flex-col gap-5"
      >
        <p className="text-texto-secundario">
          {miembro
            ? 'Se cierran sus sesiones y vuelve a ser una cuenta de oyente.'
            : 'Tiene que ser una cuenta de oyente, adulta y con el correo confirmado. Atenderá reportes, apelaciones y verificaciones; no verá datos de menores.'}
        </p>
        {!miembro && (
          <Campo
            etiqueta="Su nombre de usuario"
            value={nombreUsuario}
            onChange={(e) => setNombreUsuario(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            maxLength={30}
            error={f.errores.nombreUsuario}
          />
        )}
        <CampoContrasena
          etiqueta="Tu contraseña"
          name="contrasena"
          autoComplete="current-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          error={f.errores.contrasena}
        />
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton type="submit" aria-disabled={f.enviando}>
          {f.enviando
            ? 'Guardando…'
            : miembro
              ? 'Quitar permiso'
              : 'Dar permiso de moderar'}
        </Boton>
      </form>
    </Dialogo>
  );
}
