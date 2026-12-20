import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  colores,
  combinaciones,
  radios,
  relacionContraste,
  sombras,
  tipografia,
  type NombreColor,
} from "@escena/diseno";
import { Boton, Campo, Casilla, Logo, Pildora, Tarjeta } from "@/componentes/ui";

const esProduccion = process.env.NODE_ENV === "production";

export const metadata: Metadata = esProduccion
  ? {}
  : { title: "Sistema de diseño · Escena", robots: { index: false, follow: false } };

// Página interna para revisar tokens y componentes. Solo existe en desarrollo.

const usos: Partial<Record<NombreColor, string>> = {
  fondo: "Fondo de toda la app",
  superficie: "Tarjetas, botones secundarios, píldoras",
  borde: "Borde de superficies",
  campo: "Campos de texto y buscador",
  texto: "Texto principal",
  "texto-secundario": "Texto secundario",
  accion: "Acción principal (una por pantalla)",
  "sobre-accion": "Texto sobre amarillo",
  reaccion: "Corazones y notificaciones",
  error: "Mensajes de error",
  exito: "Variación positiva",
  hifi: "Insignia «Sin pérdida»",
  "sobre-hifi": "Texto sobre celeste",
};

const formatear = (n: number) => n.toFixed(2).replace(".", ",");

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6 border-t border-borde pt-8">
      <h2 className="text-h1">{titulo}</h2>
      {children}
    </section>
  );
}

function IconoNota() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor">
      <path d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V6.36L9 7.7v10.8Z" />
    </svg>
  );
}

export default function PaginaDiseno() {
  if (esProduccion) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 py-12 md:px-8">
      <header className="flex flex-col gap-3">
        <Logo />
        <h1 className="text-display">Sistema de diseño</h1>
        <p className="text-texto-secundario">
          Página interna para revisar los tokens y los componentes. Solo existe en desarrollo. Prueba
          a recorrerla con la tecla Tab para ver el foco.
        </p>
      </header>

      <Seccion titulo="Logo (pendiente de aprobar)">
        <p className="text-texto-secundario">
          Redibujado a partir del sistema de diseño v1. Sobre el fondo obsidiana, las piezas negras
          casi no se ven. Elige una opción para fondos oscuros.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <Tarjeta className="flex flex-col items-center gap-4">
            <Logo tamano={64} />
            <p className="text-center text-cuerpo font-semibold">A · Original</p>
            <p className="text-center text-texto-secundario">Piezas en negro #121212, como el mockup.</p>
          </Tarjeta>
          <Tarjeta className="flex flex-col items-center gap-4">
            <Logo tamano={64} colorPiezasOscuras="#FAF8F5" />
            <p className="text-center text-cuerpo font-semibold">B · Blanco cálido</p>
            <p className="text-center text-texto-secundario">Las piezas negras pasan a #FAF8F5 en fondos oscuros.</p>
          </Tarjeta>
          <Tarjeta
            className="flex flex-col items-center gap-4"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 20%, var(--degradado-primario), transparent 70%), radial-gradient(circle at 90% 30%, var(--degradado-secundario), transparent 60%)",
            }}
          >
            <Logo tamano={64} />
            {/* Velo de al menos 50% detrás del texto sobre degradado. */}
            <div className="flex flex-col gap-4 rounded-sm bg-fondo/60 p-2">
              <p className="text-center text-cuerpo font-semibold">C · Original sobre degradado</p>
              <p className="text-center text-texto">Como en «Muy pronto»: el degradado deja ver el negro.</p>
            </div>
          </Tarjeta>
        </div>
        <div className="flex flex-wrap items-center gap-6 rounded-lg bg-marca-blanco p-6">
          <Logo tamano={48} conTexto={false} />
          <span className="text-cuerpo text-marca-negro">Sobre fondo claro (referencia)</span>
        </div>
      </Seccion>

      <Seccion titulo="Colores">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(colores) as NombreColor[]).map((nombre) => (
            <div key={nombre} className="flex items-center gap-4 rounded-md border border-borde p-3">
              <span
                className="size-14 shrink-0 rounded-sm border border-borde"
                style={{ background: colores[nombre] }}
              />
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold">{nombre}</span>
                <span className="break-all text-texto-secundario">{colores[nombre]}</span>
                {usos[nombre] && <span className="text-texto-secundario">{usos[nombre]}</span>}
              </div>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Contraste (WCAG AA)">
        <p className="text-texto-secundario">
          Las pruebas de <code>packages/diseno</code> fallan si alguna combinación baja de su mínimo:
          4,5:1 para texto y 3:1 para íconos y bordes de controles.
        </p>
        <ul className="flex flex-col gap-2">
          {combinaciones.map((c) => {
            const relacion = relacionContraste(colores[c.texto], colores[c.fondo]);
            const cumple = relacion >= c.minimo;
            return (
              <li
                key={`${c.texto}-${c.fondo}-${c.minimo}`}
                className="flex flex-wrap items-center gap-4 rounded-md border border-borde p-3"
              >
                <span
                  className="inline-flex h-11 min-w-32 items-center justify-center rounded-sm border border-borde px-3 font-semibold"
                  style={{ color: colores[c.texto], background: colores[c.fondo] }}
                >
                  Escena
                </span>
                <span className="flex-1">
                  {c.uso}
                  <span className="block text-texto-secundario">
                    {c.texto} sobre {c.fondo}
                  </span>
                </span>
                <span className={cumple ? "font-semibold text-exito" : "font-semibold text-error"}>
                  {formatear(relacion)}:1 {cumple ? "✓ cumple" : "✗ no cumple"} (mín. {formatear(c.minimo)})
                </span>
              </li>
            );
          })}
        </ul>
      </Seccion>

      <Seccion titulo="Tipografía">
        <div className="flex flex-col gap-4">
          {Object.entries(tipografia).map(([nombre, t]) => (
            <div key={nombre} className="flex flex-col gap-1 border-b border-borde pb-4 md:flex-row md:items-baseline md:gap-6">
              <span className="w-40 shrink-0 text-texto-secundario">
                {nombre} · {Number.parseFloat(t.tamano) * 16} px
              </span>
              <span
                className={t.familia === "display" ? "font-display" : t.familia === "acento" ? "font-acento" : "font-sans"}
                style={{ fontSize: t.tamano, lineHeight: t.interlineado, fontWeight: Number(t.peso) }}
              >
                La historia detrás de cada canción
              </span>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Radios y sombras">
        <div className="flex flex-wrap gap-6">
          {Object.entries(radios).map(([nombre, valor]) => (
            <div key={nombre} className="flex flex-col items-center gap-2">
              <span className="size-20 border border-borde bg-superficie" style={{ borderRadius: valor }} />
              <span className="text-texto-secundario">
                {nombre} · {valor}
              </span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-2">
            <span className="size-20 rounded-full border border-borde bg-superficie" />
            <span className="text-texto-secundario">full</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          {Object.entries(sombras).map(([nombre, valor]) => (
            <div key={nombre} className="flex flex-col items-center gap-2">
              <span className="size-20 rounded-lg bg-campo" style={{ boxShadow: valor }} />
              <span className="text-texto-secundario">{nombre}</span>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Componentes">
        <div className="flex flex-col gap-4">
          <h3 className="text-h2">Botones</h3>
          <div className="flex flex-wrap items-center gap-4">
            <Boton icono={<IconoNota />}>Escuchar</Boton>
            <Boton variante="secundario">Seguir</Boton>
            <Boton aria-disabled="true">Desactivado</Boton>
          </div>
          <p className="text-texto-secundario">
            El botón desactivado sigue en el orden del teclado y no hace nada al pulsarlo. En los
            formularios, al lado se explica qué falta.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Campo etiqueta="Tu correo electrónico" type="email" placeholder="nombre@correo.com" autoComplete="email" />
          <Campo
            etiqueta="Tu correo electrónico"
            type="email"
            defaultValue="nombre@correo"
            error="Escribe un correo completo, por ejemplo nombre@correo.com"
          />
        </div>

        <Tarjeta className="flex flex-col gap-2">
          <Casilla>Acepto el tratamiento de mis datos personales (casilla sin marcar).</Casilla>
          <Casilla error="Marca la casilla para continuar.">Casilla con error.</Casilla>
        </Tarjeta>

        <div className="flex flex-wrap gap-4">
          <Pildora variante="destacada">Lanzamiento en Cúcuta y Norte de Santander</Pildora>
          <Pildora>Tema: Tocadiscos</Pildora>
          <span className="inline-flex items-center rounded-full bg-hifi px-3 py-1 text-micro text-sobre-hifi">
            Sin pérdida
          </span>
        </div>

        <Tarjeta className="flex flex-col gap-2">
          <h3 className="text-h3">Tarjeta</h3>
          <p className="text-texto-secundario">Superficie semitransparente, borde sutil y sin blur.</p>
        </Tarjeta>
      </Seccion>
    </main>
  );
}
