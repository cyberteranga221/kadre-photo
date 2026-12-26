import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: "Photo Ma — Ta photo d'identité, sans file d'attente",
  description: "Envoie ta photo depuis ton téléphone et récupère tes photos d'identité imprimées.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#0e6b5c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={jakarta.variable}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
