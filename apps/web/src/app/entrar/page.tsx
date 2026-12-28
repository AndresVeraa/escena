import type { Metadata } from 'next';
import { FormularioEntrar } from '@/componentes/cuentas/FormularioEntrar';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { Aviso } from '@/componentes/cuentas/partes';
import { rutaInterna } from '@/lib/formularios';

export const metadata: Metadata = { title: 'Entrar' };

export default async function Entrar({ searchParams }: PageProps<'/entrar'>) {
  const { volver, aviso } = await searchParams;
  return (
    <MarcoCuenta volver="/">
      {aviso === 'cuenta-eliminada' && (
        <div className="text-center">
          <Aviso tipo="listo">Eliminamos tu cuenta y tus datos.</Aviso>
        </div>
      )}
      <FormularioEntrar
        volver={rutaInterna(volver, '/')}
        correoConfirmado={aviso === 'correo-confirmado'}
      />
    </MarcoCuenta>
  );
}
