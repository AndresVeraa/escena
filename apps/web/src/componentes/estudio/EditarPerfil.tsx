'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import {
  CIUDADES,
  editarPerfilSchema,
  kitPrensaSchema,
  MAXIMO_FOTOS_PRENSA,
  NOMBRES_PLATAFORMAS,
  NOMBRES_TEMA_REPRODUCTOR,
  nuevaFotoPrensaSchema,
  perfilEstudioSchema,
  PLATAFORMAS,
  TEMAS_REPRODUCTOR,
  type EditarPerfil as Cambios,
  type KitPrensa,
  type PerfilEstudio,
  type Plataforma,
} from '@escena/tipos';
import {
  AreaTexto,
  Boton,
  Campo,
  Casilla,
  CLASE_BOTON_ICONO,
  CLASE_CHIP,
  CLASE_ENLACE_SUAVE,
  IconoBasura,
  IconoFoto,
  IconoPlataforma,
  Interruptor,
  Selector,
} from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { ElegirGeneros, ElegirRoles } from './elegir';
import { GrabarVoz } from './GrabarVoz';
import { PaginaEstudio, Panel } from './partes';
import { BotonSubir } from './SubirArchivo';

const BOTONES = {
  compartir: 'Compartir',
  boletas: 'Boletas',
  merch: 'Merch',
  contratar: 'Contratar',
  licenciar: 'Licenciar',
} as const;
type TipoBoton = keyof typeof BOTONES;

/** Lo que se escribe. Se guarda todo junto con "Guardar". */
function alFormulario(p: PerfilEstudio) {
  return {
    nombre: p.nombre,
    roles: p.roles,
    ciudad: p.ciudad,
    generos: p.generos,
    biografiaCorta: p.biografiaCorta,
    biografia: p.biografia,
    colores: p.colores,
    tema: p.tema,
    recibeFechas: p.recibeFechas,
    correoContacto: p.correoContacto ?? '',
    rider: p.kit.rider,
    bpmMinimo: p.kit.bpmMinimo?.toString() ?? '',
    bpmMaximo: p.kit.bpmMaximo?.toString() ?? '',
    enlaces: Object.fromEntries(
      PLATAFORMAS.map((x) => [
        x,
        p.enlaces.find((e) => e.plataforma === x)?.url ?? '',
      ]),
    ) as Record<Plataforma, string>,
    boton: p.botonDinamico.tipo as TipoBoton,
    botonUrl: p.botonDinamico.tipo === 'compartir' ? '' : p.botonDinamico.url,
  };
}
const bpm = (t: string) => (t.trim() === '' ? null : Number(t));

export function EditarPerfil({ inicial }: { inicial: PerfilEstudio }) {
  const router = useRouter();
  const { avisar } = useSesion();
  const f = useFormulario();
  const id = useId();
  const [perfil, setPerfil] = useState(inicial);
  const [v, setV] = useState(() => alFormulario(inicial));
  const poner = (cambio: Partial<typeof v>) => setV({ ...v, ...cambio });
  const enlacesPuestos = PLATAFORMAS.filter((p) => v.enlaces[p].trim());

  async function guardar(cambios: Cambios, mensaje: string) {
    const r = await f.enviar(() =>
      llamarApi('PATCH', '/estudio/perfil', {
        cuerpo: cambios,
        esquema: perfilEstudioSchema,
      }),
    );
    if (!r?.ok) return null;
    setPerfil(r.datos);
    avisar(mensaje);
    // El nombre y la foto también salen en el menú.
    router.refresh();
    return r.datos;
  }

  async function guardarTodo() {
    const { boton, botonUrl, ciudad, ...resto } = v;
    const { datos, errores } = validar(editarPerfilSchema, {
      ...resto,
      // Un perfil viejo puede tener otra ciudad: solo se manda si cambió.
      ...(ciudad !== perfil.ciudad ? { ciudad } : {}),
      correoContacto: v.correoContacto.trim() || null,
      bpmMinimo: bpm(v.bpmMinimo),
      bpmMaximo: bpm(v.bpmMaximo),
      enlaces: enlacesPuestos.map((plataforma) => ({
        plataforma,
        url: v.enlaces[plataforma].trim(),
      })),
      botonDinamico:
        boton === 'compartir'
          ? { tipo: boton }
          : { tipo: boton, url: botonUrl.trim() },
    });
    if (!datos) {
      f.setErrores(errores);
      f.setErrorGeneral('Revisa los campos marcados.');
      return;
    }
    const nuevo = await guardar(datos, 'Perfil guardado');
    if (nuevo) setV(alFormulario(nuevo));
  }

  const botonGuardar = (
    <Boton type="submit" form={`${id}-form`} aria-disabled={f.enviando}>
      {f.enviando ? 'Guardando…' : 'Guardar'}
    </Boton>
  );

  return (
    <PaginaEstudio
      titulo="Editar perfil"
      ancho="lectura"
      acciones={
        <>
          <Link href={`/${perfil.slug}`} className={CLASE_ENLACE_SUAVE}>
            Ver mi perfil
          </Link>
          {botonGuardar}
        </>
      }
    >
      <Panel
        titulo="Foto"
        detalle="Es lo primero que se ve en tu perfil. Mejor horizontal y de buena calidad."
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={perfil.fotoUrl}
          alt="Tu foto actual"
          width={640}
          height={360}
          className="aspect-video w-full rounded-md object-cover"
        />
        <BotonSubir
          proposito="imagen"
          icono={<IconoFoto />}
          alListo={(m) =>
            void guardar({ fotoId: m.id }, 'Foto actualizada').then(
              (p) => p && setV((antes) => ({ ...antes, colores: p.colores })),
            )
          }
        >
          Cambiar foto
        </BotonSubir>
      </Panel>

      <form
        method="post"
        id={`${id}-form`}
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(guardarTodo)}
        className="flex flex-col gap-8"
      >
        <Panel titulo="Sobre ti">
          <Campo
            etiqueta="Nombre artístico"
            maxLength={80}
            value={v.nombre}
            onChange={(e) => poner({ nombre: e.target.value })}
            error={f.errores.nombre}
          />
          <Selector
            etiqueta="Ciudad"
            opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))}
            value={v.ciudad}
            onChange={(e) => poner({ ciudad: e.target.value })}
            error={f.errores.ciudad}
          />
          <AreaTexto
            etiqueta="Presentación corta"
            ayuda="Una o dos frases, debajo de tu nombre."
            rows={2}
            maxLength={200}
            value={v.biografiaCorta}
            onChange={(e) => poner({ biografiaCorta: e.target.value })}
            error={f.errores.biografiaCorta}
          />
          <AreaTexto
            etiqueta="Biografía"
            rows={7}
            maxLength={5000}
            value={v.biografia}
            onChange={(e) => poner({ biografia: e.target.value })}
            error={f.errores.biografia}
          />
          <ElegirRoles
            roles={v.roles}
            alCambiar={(roles) => poner({ roles })}
            error={f.errores.roles}
          />
          <ElegirGeneros
            generos={v.generos}
            alCambiar={(generos) => poner({ generos })}
            error={f.errores.generos}
          />
        </Panel>

        <Panel
          titulo="Cómo se ve"
          detalle="Los colores salen de tu foto. Puedes cambiarlos a mano."
        >
          <div className="flex flex-wrap gap-6">
            {(['primario', 'secundario'] as const).map((c) => (
              <label key={c} className="flex items-center gap-3 font-semibold">
                <input
                  type="color"
                  value={v.colores[c]}
                  onChange={(e) =>
                    poner({ colores: { ...v.colores, [c]: e.target.value } })
                  }
                  className="h-12 w-16 cursor-pointer rounded-sm border border-borde bg-campo p-1"
                />
                {c === 'primario' ? 'Color principal' : 'Segundo color'}
              </label>
            ))}
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold">
              Reproductor con el que suena tu música
            </legend>
            <div className="flex flex-wrap gap-2">
              {TEMAS_REPRODUCTOR.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={v.tema === t}
                  onClick={() => poner({ tema: t })}
                  className={CLASE_CHIP}
                >
                  {NOMBRES_TEMA_REPRODUCTOR[t]}
                </button>
              ))}
            </div>
          </fieldset>
        </Panel>

        <Panel
          titulo="Botón junto a «Seguir»"
          detalle="Elige qué quieres que haga la gente que llega a tu perfil."
        >
          <div
            role="group"
            aria-label="Botón junto a Seguir"
            className="flex flex-wrap gap-2"
          >
            {(Object.keys(BOTONES) as TipoBoton[]).map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={v.boton === b}
                onClick={() => poner({ boton: b })}
                className={CLASE_CHIP}
              >
                {BOTONES[b]}
              </button>
            ))}
          </div>
          {v.boton !== 'compartir' && (
            <Campo
              etiqueta="¿A dónde lleva?"
              ayuda={
                v.boton === 'licenciar'
                  ? 'A la tienda donde ya vendes tus beats. Escena no cobra nada.'
                  : 'Pega el enlace completo, con https://'
              }
              type="url"
              inputMode="url"
              placeholder="https://"
              maxLength={500}
              value={v.botonUrl}
              onChange={(e) => poner({ botonUrl: e.target.value })}
              error={f.errores['botonDinamico.url']}
            />
          )}
        </Panel>

        <Panel
          titulo="Dónde más te escuchan"
          detalle="Los enlaces de tu perfil en cada plataforma."
        >
          {PLATAFORMAS.map((p) => (
            <div key={p} className="flex items-start gap-3">
              <IconoPlataforma
                plataforma={p}
                className="mt-10 size-7 shrink-0"
              />
              <Campo
                className="min-w-0 flex-1"
                etiqueta={NOMBRES_PLATAFORMAS[p]}
                type="url"
                inputMode="url"
                placeholder="https://"
                maxLength={500}
                value={v.enlaces[p]}
                onChange={(e) =>
                  poner({ enlaces: { ...v.enlaces, [p]: e.target.value } })
                }
                error={f.errores[`enlaces.${enlacesPuestos.indexOf(p)}.url`]}
              />
            </div>
          ))}
        </Panel>

        <Panel
          titulo="Contratación y kit de prensa"
          detalle="El kit solo lo ven otros creadores y organizadores con cuenta de creador."
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p id={`${id}-fechas`} className="font-semibold">
                Recibir solicitudes de fecha
              </p>
              <p id={`${id}-fechas-ayuda`} className="text-texto-secundario">
                Muestra «Solicitar fecha» en tu perfil. Te llegan a la Agenda y
                a tu correo.
              </p>
            </div>
            <Interruptor
              activo={v.recibeFechas}
              etiquetadoPor={`${id}-fechas`}
              descritoPor={`${id}-fechas-ayuda`}
              alCambiar={(recibeFechas) => poner({ recibeFechas })}
            />
          </div>
          <Campo
            etiqueta="Correo para contrataciones (opcional)"
            ayuda="Si lo dejas vacío, usamos el correo de tu cuenta. No se muestra en tu perfil."
            type="email"
            inputMode="email"
            maxLength={254}
            value={v.correoContacto}
            onChange={(e) => poner({ correoContacto: e.target.value })}
            error={f.errores.correoContacto}
          />
          <div className="grid grid-cols-2 gap-4">
            <Campo
              etiqueta="BPM desde"
              inputMode="numeric"
              maxLength={3}
              value={v.bpmMinimo}
              onChange={(e) => poner({ bpmMinimo: e.target.value })}
              error={f.errores.bpmMinimo && 'Entre 40 y 240.'}
            />
            <Campo
              etiqueta="BPM hasta"
              inputMode="numeric"
              maxLength={3}
              value={v.bpmMaximo}
              onChange={(e) => poner({ bpmMaximo: e.target.value })}
              error={f.errores.bpmMaximo && 'Entre 40 y 240.'}
            />
          </div>
          <AreaTexto
            etiqueta="Rider técnico"
            ayuda="Qué necesitas en el escenario: equipos, conexiones, monitores."
            rows={5}
            maxLength={3000}
            value={v.rider}
            onChange={(e) => poner({ rider: e.target.value })}
            error={f.errores.rider}
          />
        </Panel>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <div className="flex">{botonGuardar}</div>
      </form>

      <FotosDePrensa
        kit={perfil.kit}
        alCambiar={(kit) => setPerfil((p) => ({ ...p, kit }))}
      />

      <Panel
        titulo="Tu marca de voz"
        detalle="Una frase corta, como «Loma en el beat». Suena encima de las muestras de tus beats para protegerlas."
      >
        {perfil.conMarcaVoz && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="font-semibold text-exito">
              ✓ Tienes una marca de voz
            </p>
            <Boton
              variante="suave"
              aria-disabled={f.enviando}
              onClick={() =>
                void guardar({ marcaVozId: null }, 'Quitamos tu marca de voz')
              }
            >
              Quitarla
            </Boton>
          </div>
        )}
        <GrabarVoz
          proposito="marca-voz"
          alListo={(m) =>
            void guardar({ marcaVozId: m.id }, 'Marca de voz guardada')
          }
        />
        <p className="text-texto-secundario">
          Se usa en los beats que subas de ahora en adelante. En los que ya
          tienes, ábrelos y toca «Poner mi marca de voz».
        </p>
      </Panel>
    </PaginaEstudio>
  );
}

function FotosDePrensa({
  kit,
  alCambiar,
}: {
  kit: KitPrensa;
  alCambiar: (kit: KitPrensa) => void;
}) {
  const { avisar } = useSesion();
  const f = useFormulario();
  const [nueva, setNueva] = useState<{ id: string; vista: string } | null>(
    null,
  );
  const [descripcion, setDescripcion] = useState('');
  const [descargable, setDescargable] = useState(false);

  async function agregar() {
    const { datos, errores } = validar(nuevaFotoPrensaSchema, {
      medioId: nueva?.id,
      descripcion,
      descargable,
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/estudio/perfil/fotos', {
        cuerpo: datos,
        esquema: kitPrensaSchema,
      }),
    );
    if (!r?.ok) return;
    alCambiar(r.datos);
    setNueva(null);
    setDescripcion('');
    setDescargable(false);
    avisar('Foto agregada');
  }
  async function quitar(id: string) {
    const r = await llamarApi('DELETE', `/estudio/perfil/fotos/${id}`);
    if (!r.ok) return avisar(r.mensaje);
    alCambiar({ ...kit, fotos: kit.fotos.filter((x) => x.id !== id) });
  }

  return (
    <Panel
      titulo="Fotos de prensa"
      detalle={`Para afiches y notas. Hasta ${MAXIMO_FOTOS_PRENSA}. Tú decides cuáles se pueden descargar.`}
    >
      <ul className="grid grid-cols-2 gap-4 empty:hidden md:grid-cols-3">
        {kit.fotos.map((foto) => (
          <li key={foto.id} className="flex flex-col gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={foto.url}
              alt={foto.descripcion}
              className="aspect-4/3 w-full rounded-md object-cover"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-texto-secundario">
                {foto.descargable ? 'Se puede descargar' : 'Solo para ver'}
              </span>
              <button
                type="button"
                aria-label={`Quitar foto: ${foto.descripcion}`}
                onClick={() => void quitar(foto.id)}
                className={CLASE_BOTON_ICONO}
              >
                <IconoBasura />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {nueva ? (
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(agregar)}
          className="flex flex-col gap-4 rounded-md border border-borde p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={nueva.vista}
            alt="La foto que acabas de subir"
            className="max-h-64 self-start rounded-md object-contain"
          />
          <Campo
            etiqueta="¿Qué se ve en la foto?"
            ayuda="Lo leen las personas ciegas y ayuda a los medios."
            maxLength={150}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            error={f.errores.descripcion}
          />
          <Casilla
            checked={descargable}
            onChange={(e) => setDescargable(e.target.checked)}
          >
            Permitir que otros creadores la descarguen
          </Casilla>
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <div className="flex flex-wrap gap-3">
            <Boton type="submit" variante="secundario">
              Agregar foto
            </Boton>
            <Boton variante="suave" onClick={() => setNueva(null)}>
              Cancelar
            </Boton>
          </div>
        </form>
      ) : (
        kit.fotos.length < MAXIMO_FOTOS_PRENSA && (
          <BotonSubir
            proposito="imagen"
            icono={<IconoFoto />}
            alListo={(m) => m.vista && setNueva({ id: m.id, vista: m.vista })}
          >
            Subir foto
          </BotonSubir>
        )
      )}
    </Panel>
  );
}
