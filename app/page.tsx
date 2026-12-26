import Link from "next/link";
import { expressOpen, getSettings } from "@/lib/db";
import { whatsapp } from "@/lib/site";
import HeroDemo from "@/components/HeroDemo";
import Portrait from "@/components/Portrait";
import SchoolCode from "@/components/SchoolCode";
import Shell from "@/components/Shell";
import { IArrowRight, IChat, ICheck, IX } from "@/components/Icons";

export const dynamic = "force-dynamic";

const STEPS = [
  { t: "Prenez votre photo", d: "Avec l'appareil du site ou depuis votre galerie. Un repère vous aide à bien placer le visage." },
  { t: "Nous la contrôlons", d: "Chaque photo est vérifiée une par une. Si elle ne convient pas, vous voyez pourquoi dans le suivi." },
  { t: "Vous recevez vos tirages", d: "Imprimés au format 3,5 × 4,5 cm, puis remis à votre école avec votre nom." },
];
const TIPS = [
  { t: "Comme ceci", d: "De face, fond clair, visage dégagé" },
  { t: "Pas de lunettes de soleil", d: "Les yeux doivent être visibles", fault: "lunettes" },
  { t: "Pas d'ombre", d: "Mettez-vous face à la lumière", fault: "ombre" },
  { t: "Pas de tête penchée", d: "Tenez-vous bien droit", fault: "penche" },
] as const;
const PEOPLE = ["awa", "omar", "fatou"] as const;

export default async function Home() {
  const s = await getSettings();
  const { contact_phone, express: x } = s;
  // Premier prix possible : retrait, ou quartier le moins cher.
  const from = x.price + (x.pickup ? 0 : Math.min(...x.zones.map((z) => z.fee)));
  return (
    <Shell home>
      <section className="overflow-hidden bg-brand text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-x-10 px-4 pt-6 sm:px-6 lg:grid-cols-[1.080fr_1fr] lg:pt-4">
          <div className="lg:py-16">
            <h1 className="text-[2.5rem] font-extrabold leading-[1.040] tracking-[-0.030em] text-balance sm:text-6xl">
              Vos photos d&apos;identité, depuis votre téléphone
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/85">
              Envoyez votre photo. Nous la cadrons, l&apos;imprimons et la remettons à votre école.
            </p>
            <div className="mt-8 max-w-lg rounded-2xl bg-white p-5 text-ink shadow-[0_24px_60px_-24px_rgb(0_0_0/.5)]"><SchoolCode /></div>
          </div>
          <HeroDemo />
        </div>
      </section>

      {expressOpen(s) ? (
        <section className="border-b border-line bg-brand-50">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Besoin de photos en urgence ?</h2>
              <p className="mt-1 max-w-xl text-muted">
                {x.copies} photo{x.copies > 1 ? "s" : ""} d&apos;identité à partir de {new Intl.NumberFormat("fr-FR").format(from)} FCFA, {!x.zones.length ? "à retirer sur place" : x.pickup ? "à retirer ou livrées chez vous" : "livrées chez vous"}.{x.delay ? ` Délai : ${x.delay}.` : ""}
              </p>
            </div>
            <Link href="/photo-urgente" className="btn btn-primary group min-h-12 shrink-0">Commander mes photos <IArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" /></Link>
          </div>
        </section>
      ) : null}

      <section id="etapes" className="scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Comment ça marche</h2>
          <ol className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {STEPS.map(({ t, d }, i) => (
              <li key={t} className="reveal relative flex gap-5 md:block">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-lg font-extrabold text-white">{i + 1}</span>
                {i < 2 ? <span className="absolute left-14 right-[-1.750rem] top-[1.350rem] h-0.5 bg-line max-md:hidden" /> : null}
                <div className="md:mt-5">
                  <h3 className="text-xl font-bold tracking-tight">{t}</h3>
                  <p className="mt-1.5 text-muted">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-paper">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Une photo acceptée du premier coup</h2>
          <ul className="-mx-4 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-6 sm:overflow-visible sm:px-0">
            {TIPS.map((x) => {
              const bad = "fault" in x;
              return (
                <li key={x.t} className="reveal w-[62%] shrink-0 snap-center sm:w-auto">
                  <div className={`relative overflow-hidden rounded-xl ring-3 ${bad ? "ring-transparent" : "ring-ok"}`}>
                    <Portrait who="omar" fault={bad ? x.fault : undefined} className="block aspect-[35/45] w-full" />
                    <span className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-white ${bad ? "bg-danger" : "bg-ok"}`}>{bad ? <IX /> : <ICheck />}</span>
                  </div>
                  <h3 className="mt-4 font-bold">{x.t}</h3>
                  <p className="text-muted">{x.d}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="ecoles" className="scroll-mt-16 overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">Écoles et auto-écoles : toutes les photos, sans organiser de séance</h2>
            <ul className="mt-7 space-y-5">
              {[
                ["Un lien à votre nom", "Vous l'envoyez aux élèves par WhatsApp. Chacun envoie sa photo quand il veut."],
                ["Des tirages triés par nom", "Vous recevez les photos avec une feuille de distribution, école et élèves dans l'ordre."],
                ["Le paiement comme vous voulez", "Vos élèves paient à l'école, ou directement en ligne par Wave."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-4"><span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand"><ICheck className="h-4 w-4" /></span><span><b className="block text-lg">{t}</b><span className="text-muted">{d}</span></span></li>
              ))}
            </ul>
            {contact_phone ? (
              <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
                <a className="btn btn-primary min-h-12" href={`https://wa.me/${whatsapp(contact_phone)}?text=${encodeURIComponent("Bonjour, je souhaite un lien SunuPhoto pour mon école.")}`} target="_blank" rel="noopener noreferrer">
                  <IChat /> Demander un lien pour mon école
                </a>
                <span className="text-muted">WhatsApp : {contact_phone}</span>
              </div>
            ) : null}
          </div>
          <div className="reveal relative mx-auto w-full max-w-md" aria-hidden="true">
            <div className="grid grid-cols-5 gap-1.5 bg-white p-5 shadow-[0_0_0_1px_var(--color-line),0_30px_60px_-30px_rgb(17_24_43/.4)] sm:p-7">
              {Array.from({ length: 25 }).map((_, i) => <Portrait key={i} who={PEOPLE[Math.floor(i / 2) % 3]} className="block aspect-[35/45] w-full" />)}
            </div>
            <div className="absolute -bottom-6 -left-2 w-60 rotate-[-3deg] bg-white p-4 text-sm shadow-[0_0_0_1px_var(--color-line),0_20px_40px_-18px_rgb(17_24_43/.45)] sm:-left-10">
              <b>Feuille de distribution</b>
              {["DIOP Awa", "FALL Omar", "SARR Fatou"].map((n) => <span key={n} className="mt-2 flex items-center justify-between border-t border-line pt-2"><span>{n}</span><span className="text-muted">×2</span></span>)}
            </div>
          </div>
        </div>
      </section>
    </Shell>
  );
}
