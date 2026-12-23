'use client';

import { useState, type ComponentProps } from 'react';
import { Campo } from './Campo';
import { IconoOjo, IconoOjoCerrado } from './iconos';

/** Campo de contraseña con un botón para verla mientras se escribe. */
export function CampoContrasena(
  props: Omit<ComponentProps<typeof Campo>, 'type' | 'accion'>,
) {
  const [visible, setVisible] = useState(false);
  return (
    <Campo
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      maxLength={128}
      accion={
        <button
          type="button"
          aria-pressed={visible}
          aria-label={`Ver ${props.etiqueta.toLowerCase()}`}
          onClick={() => setVisible((v) => !v)}
          className="inline-flex size-11 items-center justify-center rounded-sm text-texto-secundario hover:text-texto"
        >
          {visible ? <IconoOjoCerrado /> : <IconoOjo />}
        </button>
      }
    />
  );
}
