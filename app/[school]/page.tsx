import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getSchool, getSettings, isOpen } from "@/lib/db";
import Shell from "@/components/Shell";
import StudentForm from "@/components/StudentForm";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ school: string }> };
const load = cache((slug: string) => (/^[a-z0-9-]{1,60}$/.test(slug) ? getSchool(slug) : Promise.resolve(undefined)));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const school = await load((await params).school.toLowerCase());
  return { title: school?.name ?? "Lien introuvable", robots: { index: false } };
}

export default async function SchoolPage({ params }: P) {
  const school = await load((await params).school.toLowerCase());
  if (!school) notFound();
  const s = await getSettings();
  const plural = school.copies > 1 ? "s" : "";

  return (
    <Shell>
      <section className="bg-brand text-white">
        <div className="mx-auto max-w-2xl px-4 pb-8 pt-4 sm:px-6 sm:pt-8">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-balance sm:text-4xl">Envoyez votre photo d&apos;identité</h1>
          <p className="mt-2 text-lg text-white/85">
            {school.name} : {school.copies} photo{plural} de 3,5 × 4,5 cm par élève.{" "}
            {school.online_payment ? "Le paiement se fait par Wave." : "Le paiement se fait à l'école, rien à payer ici."}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        {school.message ? (
          <p className="mb-8 whitespace-pre-line rounded-lg bg-warn-50 p-4 text-warn"><b>Message de l&apos;école.</b> {school.message}</p>
        ) : null}
        {isOpen(school, s) ? (
          <StudentForm
            // Le tarif du partenaire ne doit pas arriver chez l'élève, même dans le code de la page.
            school={{ slug: school.slug, name: school.name, price: school.online_payment ? school.price_fcfa : 0, online: school.online_payment }}
            wave={school.online_payment ? { number: s.wave_number, name: s.wave_name, link: s.wave_link } : null}
          />
        ) : (
          <div className="py-10">
            <h2 className="text-2xl font-extrabold">Les envois sont fermés pour le moment</h2>
            <p className="mt-2 text-muted">Renseignez-vous auprès de votre école pour connaître la date de réouverture.</p>
          </div>
        )}
      </div>
    </Shell>
  );
}
