import { Caveat, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";

// next/font descarga las fuentes al compilar y las sirve desde nuestro propio dominio:
// el navegador de la persona no le pide nada a Google.

/** Títulos y logo. */
export const fuenteDisplay = Space_Grotesk({
  subsets: ["latin"],
  variable: "--fuente-display",
  display: "swap",
});

/** Interfaz y lectura. */
export const fuenteSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--fuente-sans",
  display: "swap",
});

/** Acento puntual: notas cortas del artista. Solo se descarga si una página la usa. */
export const fuenteAcento = Caveat({
  subsets: ["latin"],
  variable: "--fuente-acento",
  display: "swap",
  preload: false,
});
