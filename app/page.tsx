import Link from "next/link";
import { expressOpen, getSettings } from "@/lib/db";
import { whatsapp } from "@/lib/site";
import Shell from "@/components/Shell";
import PhotoSpec from "@/components/PhotoSpec";
import SchoolCode from "@/components/SchoolCode";
import { ICamera, IPrinter, ISchool } from "@/components/Icons";

export const dynamic = "force-dynamic";

const STEPS = [
  { I: ISchool, t: "L'école partage son lien", d: "Chaque école reçoit une adresse à son nom, à envoyer aux élèves par WhatsApp ou à afficher." },
  { I: ICamera, t: "L'élève envoie sa photo", d: "Nom, téléphone, photo prise avec le téléphone. Le visage est cadré au bon format." },
  { I: IPrinter, t: "Les photos arrivent à l'école", d: "Chaque photo est contrôlée, imprimée, puis remise avec une feuille de distribution par nom." },
];

export default async function Home() {
  const s = await getSettings();
  const { contact_phone, express: x } = s;
  // Premier prix possible : retrait, ou quartier le moins cher.
  const from = x.price + (x.pickup ? 0 : Math.min(...x.zones.map((z) => z.fee)));
  return (
    <Shell>
      <section className="bg-brand text-white">
        <div className="mx-auto grid max-w-6xl items-end gap-8 px-4 pt-8 sm:px-6 md:grid-cols-2 md:gap-12 md:pt-14">
          <div className="md:pb-16">
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-balance sm:text-5xl">
              Les photos d&apos;identité de toute l&apos;école, sans déplacement
            </h1>
            <p className="mt-4 max-w-md text-lg text-white/85">
              Les élèves envoient leur photo depuis leur téléphone. Nous la cadrons, l&apos;imprimons et la remettons à l&apos;école.
            </p>
          </div>
          <PhotoSpec className="mx-auto w-full max-w-md" />
        </div>
      </section>

      <section className="border-b border-line bg-paper">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-2 md:gap-12">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Vous êtes élève ?</h2>
            <p className="mt-2 max-w-md text-muted">Ouvrez le lien envoyé par votre école, ou entrez son code pour envoyer votre photo.</p>
          </div>
          <SchoolCode />
        </div>
      </section>

      {expressOpen(s) ? (
        <section className="border-b border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Besoin de photos en urgence ?</h2>
              <p className="mt-2 max-w-xl text-muted">
                {x.copies} photo{x.copies > 1 ? "s" : ""} d&apos;identité à partir de {new Intl.NumberFormat("fr-FR").format(from)} FCFA, {!x.zones.length ? "à retirer sur place" : x.pickup ? "à retirer ou livrées chez vous" : "livrées chez vous"}.{x.delay ? ` Délai : ${x.delay}.` : ""}
              </p>
            </div>
            <Link href="/photo-urgente" className="btn btn-primary shrink-0">Commander mes photos</Link>
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Pour les écoles et auto-écoles</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {STEPS.map(({ I, t, d }) => (
            <li key={t} className="border-t-2 border-ink pt-4">
              <I className="h-7 w-7 text-brand" />
              <h3 className="mt-3 text-lg font-bold">{t}</h3>
              <p className="mt-1 text-muted">{d}</p>
            </li>
          ))}
        </ol>
        {contact_phone ? (
          <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a className="btn btn-primary" href={`https://wa.me/${whatsapp(contact_phone)}?text=${encodeURIComponent("Bonjour, je souhaite un lien SunuPhoto pour mon école.")}`} target="_blank" rel="noopener noreferrer">
              Demander un lien pour mon école
            </a>
            <span className="text-muted">WhatsApp : {contact_phone}</span>
          </div>
        ) : null}
      </section>
    </Shell>
  );
}
