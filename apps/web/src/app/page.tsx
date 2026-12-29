import type { Metadata } from 'next';
import { Feed } from '@/componentes/inicio/Feed';
import { InicioVisitantes } from '@/componentes/inicio/InicioVisitantes';
import { MuyPronto } from '@/componentes/muy-pronto/MuyPronto';
import { Marco } from '@/componentes/navegacion/Marco';
import { PORTADA_ABIERTA } from '@/config/servidor';
import { leerSesion, tieneInvitacion } from '@/lib/servidor';

export async function generateMetadata(): Promise<Metadata> {
  const { cuenta } = await leerSesion();
  return {
    title: cuenta?.activa
      ? 'Inicio'
      : PORTADA_ABIERTA
        ? { absolute: 'Escena · La música independiente, con historia' }
        : { absolute: 'Escena · Muy pronto' },
  };
}

/** Con cuenta, el feed; sin ella, la presentación (o "Muy pronto" mientras no se abra). */
export default async function PaginaInicio() {
  const { cuenta, estudio } = await leerSesion();
  if (!cuenta?.activa && !PORTADA_ABIERTA) return <MuyPronto />;
  if (!cuenta?.activa)
    return (
      <Marco>
        <InicioVisitantes />
      </Marco>
    );
  // Quien entró con un código de fundador viene a crear su perfil.
  const invitado = !estudio && !cuenta.equipo && (await tieneInvitacion());
  return (
    <Marco>
      <Feed invitado={invitado} />
    </Marco>
  );
}
