import { NOMBRES_PARENTESCO, PARENTESCOS } from '@escena/tipos';
import { Campo, Selector } from '@/componentes/ui';
import type { Errores } from '@/lib/formularios';

export type BorradorAcudiente = {
  nombre: string;
  correo: string;
  parentesco: string;
};
export const ACUDIENTE_VACIO: BorradorAcudiente = {
  nombre: '',
  correo: '',
  parentesco: '',
};

const OPCIONES = PARENTESCOS.map((valor) => ({
  valor,
  texto: NOMBRES_PARENTESCO[valor],
}));

/** Los datos del acudiente: en el registro y al cambiarlo desde la cuenta pendiente. */
export function CamposAcudiente({
  valor,
  alCambiar,
  errores,
}: {
  valor: BorradorAcudiente;
  alCambiar: (valor: BorradorAcudiente) => void;
  errores: Errores;
}) {
  return (
    <>
      <Campo
        etiqueta="Nombre de tu acudiente"
        name="acudiente-nombre"
        autoComplete="off"
        maxLength={120}
        value={valor.nombre}
        onChange={(e) => alCambiar({ ...valor, nombre: e.target.value })}
        error={errores.nombre}
      />
      <Selector
        etiqueta="Parentesco"
        name="acudiente-parentesco"
        opciones={OPCIONES}
        value={valor.parentesco}
        onChange={(e) => alCambiar({ ...valor, parentesco: e.target.value })}
        error={errores.parentesco}
      />
      <Campo
        etiqueta="Correo de tu acudiente"
        type="email"
        name="acudiente-correo"
        inputMode="email"
        autoComplete="off"
        placeholder="nombre@correo.com"
        maxLength={254}
        value={valor.correo}
        onChange={(e) => alCambiar({ ...valor, correo: e.target.value })}
        error={errores.correo}
      />
    </>
  );
}
