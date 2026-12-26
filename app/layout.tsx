import type { Metadata, Viewport } from "next";
import { Public_Sans } from "next/font/google";
import "./globals.css";

const font = Public_Sans({ subsets: ["latin"], variable: "--font-public", display: "swap" });

export const metadata: Metadata = {
  title: { default: "SunuPhoto : photos d'identité pour les écoles", template: "%s | SunuPhoto" },
  description: "L'élève envoie sa photo depuis son téléphone. Elle est cadrée au format 3,5 × 4,5 cm, imprimée et remise à l'école.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#1c3faa", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={font.variable}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
