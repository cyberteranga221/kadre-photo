import Link from "next/link";
import { expressOpen, getSettings } from "@/lib/db";
import { SITE, whatsapp } from "@/lib/site";
import SchoolCode from "@/components/SchoolCode";
import Shell from "@/components/Shell";
import Studio from "@/components/home/Studio";
import Wall from "@/components/home/Wall";
import Zoom from "@/components/home/Zoom";
import { Mark } from "@/components/Logo";
import { IArrowRight, IBolt, IChat, ICheck, IX } from "@/components/Icons";

export const dynamic = "force-dynamic";

const AVOID = [
  { src: "non-lunettes", t: "Lunettes de soleil", d: "On doit voir vos yeux." },
  { src: "non-sombre", t: "Trop d'ombre", d: "Mettez-vous face à la lumière." },
  { src: "non-penche", t: "Tête penchée", d: "Tenez-vous droit, de face." },
];
const PERKS = [
  ["Un lien à votre nom", "École, entreprise, club : partagez-le dans le groupe WhatsApp. Chacun envoie sa photo quand il veut."],
  ["Des tirages triés", "Les photos arrivent classées, avec la feuille de distribution."],
  ["Le paiement à votre façon", "Chacun paie sur place, ou en ligne par Wave."],
];

export default async function Home() {
  const s = await getSettings();
  const { contact_phone, express: x } = s;
  const open = expressOpen(s);
  // Premier prix possible : retrait, ou quartier le moins cher.
  const from = open ? x.price + (x.pickup ? 0 : Math.min(...x.zones.map((z) => z.fee))) : 0;
  const write = (text: string) => (contact_phone ? `https://wa.me/${whatsapp(contact_phone)}?text=${encodeURIComponent(text)}` : null);
  const ask = write("Bonjour, je souhaite un lien SunuPhoto pour mon groupe.");
  // Commande individuelle : en ligne si elle est ouverte, sinon par WhatsApp.
  const order = open ? "/photo-urgente" : write("Bonjour, je voudrais commander des photos d'identité.");
  const away = open ? {} : { target: "_blank", rel: "noopener noreferrer" };

  return (
    <Shell home>
      <section className="hero">
        <Wall className="hero-wall" />
        <div className="hero-in">
          <div className="relative z-10">
            <h1 className="display hero-title">
              <span className="rise">Votre selfie</span>
              <span className="rise" style={{ animationDelay: ".08s" }}>devient une</span>
              <span className="rise" style={{ animationDelay: ".16s" }}><span className="marked">photo d&apos;identité<i /><i /><i /><i /></span></span>
            </h1>
            <p className="mt-7 max-w-xl text-lg text-haze sm:text-xl">
              Pour un dossier, un examen, un permis ou un badge. Prenez-la avec votre téléphone, nous la cadrons et nous l&apos;imprimons.
            </p>
            {order ? (
              <a href={order} {...away} className="group mt-8 flex max-w-xl items-center gap-4 rounded-2xl bg-sun p-4 text-night transition-colors hover:bg-[#ffd070] sm:p-5">
                {open ? <IBolt className="h-7 w-7 shrink-0" /> : <IChat className="h-7 w-7 shrink-0" />}
                <span className="flex-1"><b className="block text-xl leading-tight sm:text-2xl">Commander mes photos</b>
                  <span className="mt-0.5 block font-medium">{open ? `${x.copies} photos à partir de ${new Intl.NumberFormat("fr-FR").format(from)} FCFA${x.delay ? `, ${x.delay}` : ""}` : "Écrivez-nous sur WhatsApp"}</span></span>
                <IArrowRight className="h-7 w-7 shrink-0 transition-transform group-hover:translate-x-1" />
              </a>
            ) : null}
            <div className={`max-w-xl ${order ? "mt-5" : "mt-8"}`}><SchoolCode hero /></div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-haze">
              {["Sans compte à créer", "Chaque photo est contrôlée"].map((t) => <li key={t} className="flex items-center gap-2"><ICheck className="h-4 w-4 text-sun" />{t}</li>)}
            </ul>
          </div>
          <Studio />
        </div>
      </section>

      <Zoom />

      <section className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 md:py-28">
        <h2 className="display max-w-3xl text-[2.1rem] sm:text-5xl">Une photo acceptée du premier coup</h2>
        <div className="mt-12 grid gap-4 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
          <figure className="reveal relative overflow-hidden rounded-3xl bg-[#eef0f6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/oui.webp" alt="Homme de face, visage dégagé, devant un mur clair" width={700} height={900} loading="lazy" className="h-full max-h-[42rem] w-full object-cover object-top" />
            <figcaption className="absolute inset-x-3 bottom-3 flex items-center gap-4 rounded-2xl bg-night p-4 sm:inset-x-4 sm:bottom-4 sm:p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ok-lit text-night"><ICheck /></span>
              <span><b className="block text-xl">Comme ceci</b><span className="text-haze">De face, mur clair, visage bien éclairé.</span></span>
            </figcaption>
          </figure>
          <ul className="grid gap-4 lg:gap-6">
            {AVOID.map((a) => (
              <li key={a.t} className="reveal flex min-h-36 items-stretch overflow-hidden rounded-3xl bg-night-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/photos/${a.src}.webp`} alt="" width={490} height={630} loading="lazy" className="w-32 shrink-0 object-cover sm:w-44" />
                <div className="flex flex-1 items-center justify-between gap-3 p-5 sm:p-7">
                  <div><h3 className="text-xl font-bold sm:text-2xl">{a.t}</h3><p className="mt-1 text-haze">{a.d}</p></div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-white/25 text-white/80"><IX /></span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="groupes" className="scroll-mt-16 bg-brand">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h2 className="display text-[2.1rem] text-balance sm:text-5xl">Tout un groupe, sans organiser de séance photo</h2>
            <dl className="mt-10 grid gap-7">
              {PERKS.map(([t, d]) => <div key={t} className="border-t border-white/25 pt-5"><dt className="text-xl font-bold">{t}</dt><dd className="mt-1 text-white/85">{d}</dd></div>)}
            </dl>
            {ask ? (
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a className="btn btn-sun min-h-14 whitespace-normal px-5 sm:px-7 sm:text-lg" href={ask} target="_blank" rel="noopener noreferrer"><IChat /> Demander un lien pour mon groupe</a>
                <span className="text-white/85">WhatsApp : {contact_phone}</span>
              </div>
            ) : null}
          </div>
          <div className="reveal mx-auto w-full max-w-md" aria-hidden="true">
            <div className="ml-auto w-[88%] rounded-3xl rounded-br-md bg-white p-2 text-ink shadow-[0_40px_80px_-30px_rgb(0_0_0/.6)]">
              <div className="grid grid-cols-4 gap-1 overflow-hidden rounded-[1.1rem]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {[1, 6, 5, 8].map((n) => <img key={n} src={`/photos/id-${n}.webp`} alt="" width={280} height={360} loading="lazy" className="w-full" />)}
              </div>
              <div className="flex items-center gap-3 px-3 py-3"><Mark className="h-9 w-auto fill-brand" /><span className="leading-tight"><b className="block">Votre groupe, photos d&apos;identité</b><span className="text-sm text-muted">{new URL(SITE).host}/votre-groupe</span></span></div>
              <p className="px-3 pb-3">Bonjour à tous, envoyez votre photo avec ce lien avant vendredi.</p>
            </div>
            <div className="mt-3 w-fit rounded-3xl rounded-bl-md bg-night px-5 py-3">C&apos;est envoyé, merci !</div>
            <div className="mt-2 w-fit rounded-3xl rounded-bl-md bg-night px-5 py-3">Moi aussi</div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <Wall className="end-wall" />
        <div className="relative mx-auto max-w-3xl px-4 py-28 text-center sm:px-6 md:py-40">
          <h2 className="display text-[2.6rem] sm:text-7xl">À vous de poser</h2>
          <p className="mx-auto mt-5 max-w-lg text-lg text-balance text-haze sm:text-xl">Commandez pour vous, ou entrez le code de votre groupe.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {order ? <a href={order} {...away} className="btn btn-sun min-h-14 px-8 text-lg">Commander mes photos <IArrowRight /></a> : null}
            <a href="#code" className={`btn min-h-14 px-8 text-lg ${order ? "border-white/40 hover:bg-white/10" : "btn-sun"}`}>J&apos;ai un code</a>
          </div>
        </div>
      </section>
    </Shell>
  );
}
