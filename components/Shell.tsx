import Link from "next/link";
import { Logo } from "./Logo";

/** En-tête et pied de page des pages publiques. */
export default function Shell({ children, follow = true }: { children: React.ReactNode; follow?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" aria-label="SunuPhoto, accueil"><Logo invert /></Link>
          {follow ? (
            <Link href="/suivi" className="py-2 text-sm font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">
              Suivre ma demande
            </Link>
          ) : null}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted sm:px-6">
          Les photos servent uniquement à l&apos;impression des photos d&apos;identité.
        </p>
      </footer>
    </div>
  );
}
