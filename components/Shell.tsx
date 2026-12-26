import Link from "next/link";
import { ISearch } from "./Icons";
import { Logo } from "./Logo";

/** En-tête et pied de page des pages publiques. */
export default function Shell({ children, follow = true, home = false }: { children: React.ReactNode; follow?: boolean; home?: boolean }) {
  return (
    <div className={`flex min-h-dvh flex-col ${home ? "bg-night text-white" : ""}`}>
      <header className="sticky top-0 z-30 bg-night text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="SunuPhoto, accueil"><Logo invert /></Link>
          <nav aria-label="Menu" className="flex items-center gap-1">
            {home ? (
              <>
                <a href="#etapes" className="rounded-lg px-3 py-2 font-semibold text-white/85 transition-colors hover:text-white max-md:hidden">Comment ça marche</a>
                <a href="#ecoles" className="rounded-lg px-3 py-2 font-semibold text-white/85 transition-colors hover:text-white max-md:hidden">Pour les écoles</a>
              </>
            ) : null}
            {follow ? <Link href="/suivi" className="btn btn-sm border-white/40 hover:bg-white/10 sm:ml-2"><ISearch className="h-4 w-4" /> Suivre<span className="-ml-1 max-sm:sr-only"> ma demande</span></Link> : null}
          </nav>
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
      <footer className="border-t border-white/10 bg-night text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-10 gap-y-5 px-4 py-8 sm:px-6">
          <div>
            <Logo invert />
            <p className="mt-3 max-w-sm text-sm text-white/70">Vos photos servent uniquement à l&apos;impression de vos photos d&apos;identité.{home ? " Portraits de cette page : modèles, Pexels." : ""}</p>
          </div>
          <nav aria-label="Pied de page" className="flex flex-wrap gap-x-6 gap-y-1 font-semibold">
            <Link href="/" className="py-2 text-white/85 hover:text-white">Accueil</Link>
            <Link href="/suivi" className="py-2 text-white/85 hover:text-white">Suivre ma demande</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Bandeau bleu des pages intérieures. */
export function Banner({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="banner text-white">
      <div className="mx-auto max-w-2xl px-4 pb-16 pt-7 sm:px-6 sm:pb-20 sm:pt-12">
        <h1 className="display text-[1.9rem] text-balance sm:text-5xl">{title}</h1>
        {children ? <p className="mt-3 text-haze sm:text-lg">{children}</p> : null}
      </div>
    </section>
  );
}

/** Feuille blanche posée sur le bandeau : le contenu de la page. */
export function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 bg-paper pb-12">
      <div className="mx-auto -mt-10 max-w-2xl px-3 sm:-mt-12 sm:px-6">
        <div className="animate-page rounded-2xl bg-white p-5 shadow-[0_18px_50px_-20px_rgb(17_24_43/.3)] sm:p-8">{children}</div>
      </div>
    </div>
  );
}
