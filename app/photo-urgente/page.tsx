import type { Metadata } from "next";
import { expressOpen, getSettings } from "@/lib/db";
import { whatsapp } from "@/lib/site";
import Shell, { Banner, Card } from "@/components/Shell";
import StudentForm from "@/components/StudentForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Commandez vos photos d'identité",
  description: "Envoyez votre photo depuis votre téléphone. Nous la cadrons au format 3,5 × 4,5 cm, l'imprimons et vous la livrons.",
};

export default async function UrgentPage() {
  const s = await getSettings();
  const x = s.express;
  const open = expressOpen(s);
  const how = x.zones.length ? (x.pickup ? "livrées chez vous ou à retirer" : "livrées chez vous") : "à retirer sur place";
  return (
    <Shell>
      <Banner title="Commandez vos photos d'identité">
        {open
          ? `${x.copies} photo${x.copies > 1 ? "s" : ""} de 3,5 × 4,5 cm, ${how}.${x.delay ? ` Délai : ${x.delay}.` : ""}`
          : "Vos photos imprimées sans vous déplacer."}
      </Banner>
      <Card>
        {open ? (
          <StudentForm
            school={{ slug: "", name: "", copies: x.copies, price: x.price, online: true }}
            express={{ price: x.price, pickup: x.pickup, zones: x.zones }}
            wave={{ number: s.wave_number, name: s.wave_name, link: s.wave_link }}
          />
        ) : (
          <div className="py-10">
            <h2 className="text-2xl font-extrabold">Les commandes en ligne sont fermées pour le moment</h2>
            <p className="mt-2 text-muted">Si votre école ou votre groupe a un lien SunuPhoto, vous pouvez l&apos;utiliser.</p>
            {s.contact_phone ? (
              <a className="btn btn-primary mt-6" href={`https://wa.me/${whatsapp(s.contact_phone)}`} target="_blank" rel="noopener noreferrer">Nous écrire sur WhatsApp</a>
            ) : null}
          </div>
        )}
      </Card>
    </Shell>
  );
}
