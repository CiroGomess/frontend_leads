import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maps Leads — Prospecção de Empresas B2B",
  description:
    "Plataforma profissional para buscar empresas (leads B2B) no Google Maps, analisar oportunidades e exportar planilhas.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
