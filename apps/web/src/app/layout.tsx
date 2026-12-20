import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Escena",
  description: "La casa de la música independiente.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
