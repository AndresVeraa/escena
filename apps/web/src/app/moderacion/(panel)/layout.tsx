import type { ReactNode } from 'react';
import { panelModeracionSchema } from '@escena/tipos';
import { MarcoModeracion } from '@/componentes/moderacion/MarcoModeracion';
import { pedirPanel } from '@/lib/panel';

export default async function LayoutModeracion({
  children,
}: {
  children: ReactNode;
}) {
  const { rol, casos, apelaciones, porVerificar, menores, fallas } =
    await pedirPanel('/panel', panelModeracionSchema);
  return (
    <MarcoModeracion
      rol={rol}
      contadores={{ casos, apelaciones, porVerificar, menores, fallas }}
    >
      {children}
    </MarcoModeracion>
  );
}
