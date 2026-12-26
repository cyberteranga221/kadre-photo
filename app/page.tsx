import { getSettings } from "@/lib/db";
import { Logo } from "@/components/Logo";
import StudentForm from "@/components/StudentForm";
import HeroVisual from "@/components/HeroVisual";
import Backdrop from "@/components/Backdrop";
import Reveal from "@/components/Reveal";
import { IArrowRight, ICamera, IShield, ISparkle, IWallet, IPrinter, IBolt } from "@/components/Icons";
import Link from "next/link";

export const dynamic = "force-dynamic";

const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";

export default async function Home() {
  const s = await getSettings();
  const online = s.online_payment;
  const open = s.accepting && (!online || !!(s.wave_number || s.wave_link));
  const offers = [...(s.offers || [])].sort((a, b) => a.copies - b.copies);
  const minPrice = offers.length ? Math.min(...offers.map((o) => o.price)) : s.price_fcfa;
  const price = fcfa(minPrice);

  return (
    <main className="min-h-dvh">
      {/* ---------- HERO ---------- */}
      <section className="relative isolate overflow-hidden bg-night pb-32 text-white sm:pb-40">
        <Backdrop />
        <div className="relative mx-auto max-w-6xl px-5">
          <header className="flex items-center justify-between py-5">
            <Logo sub={s.school_name} light />
            <Link href="/suivi" className="btn btn-glass px-4 py-2 text-sm">
              Suivre ma demande
            </Link>
          </header>

          <div className="grid items-center gap-10 pt-6 md:grid-cols-[1.05fr_.95fr] md:pt-14">
            <div>
              <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 backdrop-blur">
                <span className={`h-2 w-2 rounded-full ${open ? "pulse-dot bg-emerald-400" : "bg-white/40"}`} />
                {open ? "Commandes ouvertes" : "Commandes fermées pour le moment"}
              </p>
              <h1 className="animate-rise mt-5 text-[2.6rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl" style={{ animationDelay: ".08s" }}>
                Ta photo d&apos;identité,
                <br />
                <span className="text-gradient">sans bouger.</span>
              </h1>
              <p className="animate-rise mt-5 max-w-md text-base text-white/65 sm:text-lg" style={{ animationDelay: ".16s" }}>
                {online ? "Un selfie, un paiement Wave, c'est envoyé." : "Tu as déjà payé ? Un selfie et c'est envoyé."} On détecte ton visage, on cadre au format officiel et on imprime.
              </p>
              <div className="animate-rise mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: ".24s" }}>
                {open ? (
                  <a href="#commande" className="btn btn-sun group px-6 py-4 text-base">
                    {online ? <>Commander · {offers.length > 1 ? "dès " : ""}{price}</> : "Envoyer ma photo"}
                    <IArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
                  </a>
                ) : null}
                <span className="text-sm text-white/50">{online ? "Moins de 2 minutes" : "Moins d'une minute"}</span>
              </div>
              {offers.length ? (
                <div className="animate-rise mt-6 flex flex-wrap gap-2" style={{ animationDelay: ".28s" }}>
                  {offers.map((o) => (
                    <span key={o.copies} className="inline-flex items-baseline gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 backdrop-blur">
                      <b className="text-white">{o.copies} photos</b>
                      {online ? <span className="text-sm font-bold text-sun">{fcfa(o.price)}</span> : null}
                    </span>
                  ))}
                </div>
              ) : null}
              <ul className="animate-rise mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/70" style={{ animationDelay: ".32s" }}>
                <li className="flex items-center gap-2"><ISparkle className="h-4 w-4 text-sun" /> Cadrage automatique</li>
                <li className="flex items-center gap-2"><IBolt className="h-4 w-4 text-sun" /> {online ? "Paiement Wave" : "Envoi rapide"}</li>
                <li className="flex items-center gap-2"><IShield className="h-4 w-4 text-sun" /> Photos privées</li>
              </ul>
            </div>
            <div className="animate-rise" style={{ animationDelay: ".2s" }}>
              <HeroVisual price={online ? (offers.length > 1 ? `dès ${price}` : price) : null} />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- FORMULAIRE ---------- */}
      <section id="commande" className="relative z-10 mx-auto -mt-20 max-w-3xl scroll-mt-6 px-4 sm:-mt-24">
        {s.message ? (
          <div className="animate-rise mb-4 flex items-start gap-3 rounded-2xl border border-sun/40 bg-sun-50 p-4 text-sm shadow-lg shadow-black/5">
            <span className="text-lg leading-none">📣</span>
            <p>{s.message}</p>
          </div>
        ) : null}
        {open ? (
          <StudentForm
            settings={{
              online,
              offers,
              waveNumber: s.wave_number,
              waveName: s.wave_name,
              waveLink: s.wave_link,
            }}
          />
        ) : (
          <div className="panel p-10 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-paper text-2xl">⏸</div>
            <h2 className="mt-4 text-xl font-extrabold">Les envois sont fermés pour le moment</h2>
            <p className="mt-1 text-muted">Reviens un peu plus tard.</p>
          </div>
        )}
      </section>

      {/* ---------- COMMENT ÇA MARCHE ---------- */}
      <section className="mx-auto max-w-5xl px-5 py-24">
        <Reveal>
          <p className="text-center text-sm font-bold uppercase tracking-[.2em] text-brand">Comment ça marche</p>
          <h2 className="mx-auto mt-3 max-w-xl text-center text-3xl font-extrabold tracking-tight sm:text-4xl">
            Trois étapes. Zéro file d&apos;attente.
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            { i: <ICamera className="h-6 w-6" />, t: "Prends ta photo", d: "Devant un mur clair, de face. L'appli trouve ton visage et la cadre au millimètre." },
            online
              ? { i: <IWallet className="h-6 w-6" />, t: "Paie avec Wave", d: `Choisis ta formule (${offers.map((o) => `${o.copies} photos : ${fcfa(o.price)}`).join(", ")}), paie avec Wave et joins la capture du reçu.` }
              : { i: <IBolt className="h-6 w-6" />, t: "Envoie ta demande", d: "Tu as déjà payé en espèces : vérifie tes infos et envoie. Rien à payer sur le site." },
            { i: <IPrinter className="h-6 w-6" />, t: "Récupère tes photos", d: "On vérifie, on imprime au format 3,5 × 4,5 cm. Tu suis tout avec ton code." },
          ].map((x, k) => (
            <Reveal key={x.t} delay={k * 120}>
              <div className="card group relative h-full overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5">
                <span className="absolute right-5 top-4 text-6xl font-black text-paper transition group-hover:text-brand-50">{k + 1}</span>
                <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-mint text-white shadow-lg shadow-brand/30 transition group-hover:scale-110 group-hover:rotate-[-4deg]">
                  {x.i}
                </div>
                <h3 className="relative mt-5 text-lg font-bold">{x.t}</h3>
                <p className="relative mt-1.5 text-sm leading-relaxed text-muted">{x.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <footer className="border-t border-line py-8 text-center text-xs text-muted">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-5 sm:flex-row">
          <Logo />
          <p>Tes photos servent uniquement à l&apos;impression et sont supprimées après distribution.</p>
        </div>
      </footer>
    </main>
  );
}
