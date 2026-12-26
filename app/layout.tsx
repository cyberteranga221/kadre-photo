import type { Metadata, Viewport } from "next";
import { Archivo, Public_Sans } from "next/font/google";
import { SITE } from "@/lib/site";
import "./globals.css";

const font = Public_Sans({ subsets: ["latin"], variable: "--font-public", display: "swap" });
const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "SunuPhoto : vos photos d'identité depuis votre téléphone", template: "%s | SunuPhoto" },
  description: "Envoyez votre photo depuis votre téléphone. Nous la cadrons au format 3,5 × 4,5 cm et nous l'imprimons. Pour vous, votre école ou votre groupe.",
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
  // Aperçu affiché quand le lien est partagé (WhatsApp, Facebook).
  openGraph: { siteName: "SunuPhoto", locale: "fr_FR", type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: "SunuPhoto" }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#080d1c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${font.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
