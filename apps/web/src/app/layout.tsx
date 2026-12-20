import type { Metadata, Viewport } from "next";
import { fuenteAcento, fuenteDisplay, fuenteSans } from "./fuentes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Escena",
  description: "La casa de la música independiente.",
};

export const viewport: Viewport = {
  themeColor: "#0B0D10",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-CO"
      className={`${fuenteDisplay.variable} ${fuenteSans.variable} ${fuenteAcento.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
