import type { Metadata } from "next";
import { expressOpen, getSettings } from "@/lib/db";
import { whatsapp } from "@/lib/site";
import Shell from "@/components/Shell";
import StudentForm from "@/components/StudentForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Photo d'identité urgente",
  description: "Envoyez votre photo depuis votre téléphone. Nous la cadrons au format 3,5 × 4,5 cm, l'imprimons et vous la livrons.",
};

export default async function UrgentPage() {
  const s = await getSettings();
  const x = s.express;
  const open = expressOpen(s);
  const how = x.zones.length ? (x.pickup ? "livrées chez vous ou à retirer" : "livrées chez vous") : "à retirer sur place";
  return (
    <Shell>
      <section className="bg-brand text-white">
        <div className="mx-auto max-w-2xl px-4 pb-8 pt-4 sm:px-6 sm:pt-8">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-balance sm:text-4xl">Photo d&apos;identité urgente</h1>
          <p className="mt-2 text-lg text-white/85">
            {open
              ? `${x.copies} photo${x.copies > 1 ? "s" : ""} de 3,5 × 4,5 cm, ${how}.${x.delay ? ` Délai : ${x.delay}.` : ""}`
              : "Vos photos imprimées sans vous déplacer."}
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        {open ? (
          <StudentForm
            school={{ slug: "", name: "", price: x.price, online: true }}
            express={{ price: x.price, pickup: x.pickup, zones: x.zones }}
            wave={{ number: s.wave_number, name: s.wave_name, link: s.wave_link }}
          />
        ) : (
          <div className="py-10">
            <h2 className="text-2xl font-extrabold">Ce service n&apos;est pas ouvert pour le moment</h2>
            <p className="mt-2 text-muted">Si vous êtes élève, utilisez le lien envoyé par votre école.</p>
            {s.contact_phone ? (
              <a className="btn btn-primary mt-6" href={`https://wa.me/${whatsapp(s.contact_phone)}`} target="_blank" rel="noopener noreferrer">Nous écrire sur WhatsApp</a>
            ) : null}
          </div>
        )}
      </div>
    </Shell>
  );
}
