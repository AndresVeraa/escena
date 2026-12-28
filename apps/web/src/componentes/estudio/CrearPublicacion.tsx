'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import {
  conIdSchema,
  nuevaPublicacionSchema,
  type EstadoDeMedio,
} from '@escena/tipos';
import {
  AreaTexto,
  Boton,
  Campo,
  CLASE_CHIP,
  IconoCerrar,
  IconoFoto,
  Interruptor,
  Selector,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { GrabarVoz } from './GrabarVoz';
import { MuestraAudio } from './MuestraAudio';
import { Nota, Panel } from './partes';
import { BotonSubir } from './SubirArchivo';

const FORMATOS = {
  texto: 'Texto',
  foto: 'Foto',
  voz: 'Nota de voz',
  adelanto: 'Adelanto',
  cancion: 'Canción',
} as const;
type Formato = keyof typeof FORMATOS;

/** Texto, foto, nota de voz, adelanto de algo que viene o una canción ya publicada. */
export function CrearPublicacion({
  canciones,
}: {
  canciones: { id: string; titulo: string }[];
}) {
  const router = useRouter();
  const id = useId();
  const f = useFormulario();
  const { avisar, estudio } = useSesion();
  const [formato, setFormato] = useState<Formato>('texto');
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<EstadoDeMedio | null>(null);
  const [fotoDescripcion, setFotoDescripcion] = useState('');
  const [audio, setAudio] = useState<EstadoDeMedio | null>(null);
  const [audioTitulo, setAudioTitulo] = useState('');
  const [cancionId, setCancionId] = useState('');
  const [explicita, setExplicita] = useState(false);
  const [exclusiva, setExclusiva] = useState(false);
  const conAudio = formato === 'voz' || formato === 'adelanto';
  const verificado = estudio?.verificacion === 'verificado';

  async function publicar() {
    const { datos, errores } = validar(nuevaPublicacionSchema, {
      texto,
      ...(formato === 'foto' && foto
        ? { fotoId: foto.id, fotoDescripcion }
        : {}),
      ...(conAudio && audio
        ? {
            audioId: audio.id,
            audioTitulo:
              audioTitulo || (formato === 'voz' ? 'Nota de voz' : 'Adelanto'),
          }
        : {}),
      ...(formato === 'cancion' && cancionId ? { cancionId } : {}),
      explicita,
      exclusiva,
    });
    if (!datos) return f.setErrores(errores);
    const falta =
      formato === 'foto' && !foto
        ? 'Elige la foto.'
        : conAudio && !audio
          ? 'Graba o sube el audio.'
          : formato === 'cancion' && !cancionId
            ? 'Elige la canción.'
            : null;
    if (falta) return f.setErrorGeneral(falta);
    const r = await f.enviar(() =>
      llamarApi('POST', '/estudio/publicaciones', {
        cuerpo: datos,
        esquema: conIdSchema,
      }),
    );
    if (!r?.ok) return;
    avisar('Publicado');
    router.push(`/publicaciones/${r.datos.id}`);
    router.refresh();
  }

  if (!verificado)
    return (
      <Nota>
        <p>
          Podrás publicar cuando tu perfil quede verificado. Mientras tanto,
          prepara tu música y{' '}
          <Link href="/estudio/perfil" className="underline underline-offset-4">
            completa tu perfil
          </Link>
          .
        </p>
      </Nota>
    );

  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(publicar)}
      className="flex flex-col gap-6"
    >
      <div
        role="group"
        aria-label="Formato de la publicación"
        className="carrusel -mx-4 flex gap-2 overflow-x-auto px-4 py-1"
      >
        {(Object.keys(FORMATOS) as Formato[]).map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={formato === x}
            onClick={() => setFormato(x)}
            className={CLASE_CHIP}
          >
            {FORMATOS[x]}
          </button>
        ))}
      </div>
      <Panel>
        <AreaTexto
          etiqueta={formato === 'texto' ? 'Tu publicación' : 'Texto (opcional)'}
          placeholder="¿Qué quieres contar?"
          rows={formato === 'texto' ? 7 : 3}
          maxLength={2000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          error={f.errores.texto}
        />
        {formato === 'foto' &&
          (foto?.vista ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={foto.vista}
                alt="La foto que vas a publicar"
                className="max-h-96 rounded-md object-contain"
              />
              <Campo
                etiqueta="¿Qué se ve en la foto?"
                ayuda="Lo leen las personas ciegas. En pocas palabras."
                maxLength={250}
                value={fotoDescripcion}
                onChange={(e) => setFotoDescripcion(e.target.value)}
                error={f.errores.fotoDescripcion}
              />
              <Boton
                variante="suave"
                icono={<IconoCerrar />}
                className="self-start"
                onClick={() => setFoto(null)}
              >
                Quitar foto
              </Boton>
            </>
          ) : (
            <BotonSubir
              proposito="imagen"
              icono={<IconoFoto />}
              alListo={setFoto}
            >
              Elegir foto
            </BotonSubir>
          ))}
        {conAudio &&
          (audio?.vista ? (
            <>
              <MuestraAudio
                url={audio.vista}
                nombre="tu audio"
                duracion={audio.duracionSegundos ?? 0}
              />
              <Campo
                etiqueta="Título del audio"
                maxLength={120}
                placeholder={formato === 'voz' ? 'Nota de voz' : 'Adelanto'}
                value={audioTitulo}
                onChange={(e) => setAudioTitulo(e.target.value)}
                error={f.errores.audioTitulo}
              />
              <Boton
                variante="suave"
                icono={<IconoCerrar />}
                className="self-start"
                onClick={() => setAudio(null)}
              >
                Quitar audio
              </Boton>
            </>
          ) : (
            <GrabarVoz proposito="audio-publicacion" alListo={setAudio} />
          ))}
        {formato === 'cancion' &&
          (canciones.length > 0 ? (
            <Selector
              etiqueta="Canción"
              opciones={canciones.map((c) => ({
                valor: c.id,
                texto: c.titulo,
              }))}
              value={cancionId}
              onChange={(e) => setCancionId(e.target.value)}
            />
          ) : (
            <p className="text-texto-secundario">
              Todavía no tienes canciones publicadas.
            </p>
          ))}
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p id={`${id}-circulo`} className="font-semibold">
              Para mi círculo
            </p>
            <p id={`${id}-circulo-ayuda`} className="text-texto-secundario">
              Gratis durante el lanzamiento: por ahora todos podrán verla, con
              ese aviso.
            </p>
          </div>
          <Interruptor
            activo={exclusiva}
            alCambiar={setExclusiva}
            etiquetadoPor={`${id}-circulo`}
            descritoPor={`${id}-circulo-ayuda`}
          />
        </div>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p id={`${id}-explicita`} className="font-semibold">
              Contenido explícito (+18)
            </p>
            <p id={`${id}-ayuda`} className="text-texto-secundario">
              Solo lo ven adultos que lo tengan activado. No se permiten
              imágenes sexuales.
            </p>
          </div>
          <Interruptor
            activo={explicita}
            alCambiar={setExplicita}
            etiquetadoPor={`${id}-explicita`}
            descritoPor={`${id}-ayuda`}
          />
        </div>
      </Panel>
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      <Boton type="submit" aria-disabled={f.enviando} className="md:self-start">
        {f.enviando ? 'Publicando…' : 'Publicar'}
      </Boton>
    </form>
  );
}
