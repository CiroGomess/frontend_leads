import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prospex AI — Inteligência Comercial & Prospecção B2B",
  description:
    "Plataforma inteligente de prospecção B2B, disparos em WhatsApp e E-mail com IA, atendimento em tempo real e Funil CRM.",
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
