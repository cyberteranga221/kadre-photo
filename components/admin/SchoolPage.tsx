"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IArrowLeft, IChat, ICopy, IExternal, IPlus, ISchool } from "@/components/Icons";
import { useAdmin } from "./store";
import { PaymentForm, SchoolForm } from "./SchoolForm";
import PaymentList from "./PaymentList";
import { Badge, Empty, PageHead, Panel, Photo, Sheet } from "./ui";
import { api, balance, fcfa, plural, when } from "./shared";

export default function SchoolPage() {
  const { id } = useParams<{ id: string }>();
  const { byId, rows, payments, loading, load, flash, ask, open } = useAdmin();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [pay, setPay] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const s = byId.get(id);
  if (loading) return <div className="skeleton h-96 rounded-xl" />;
  if (!s) return <div className="box"><Empty I={ISchool} title="École introuvable" action={<Link className="btn btn-primary" href="/admin/ecoles">Voir les écoles</Link>} /></div>;

  const link = `${origin}/${s.slug}`;
  const mine = rows.filter((r) => r.school_id === s.id);
  const paid = payments.filter((p) => p.school_id === s.id);
  const due = balance(s);
  const share = s.billed ? Math.min(100, Math.round((s.paid / s.billed) * 100)) : 0;

  return (
    <>
      <Link href="/admin/ecoles" className="-ml-1 mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><IArrowLeft className="h-4 w-4" /> Écoles</Link>
      <PageHead title={s.name} sub={<>{plural(s.copies, "photo")} par élève. {s.online_payment ? `L'élève paie ${fcfa(s.price_fcfa)} par Wave.` : `L'école te paie ${fcfa(s.price_fcfa)} par élève.`}{s.accepting ? null : <b className="text-danger"> Envois fermés.</b>}</>}>
        <button className="btn btn-ghost" onClick={() => setEdit(true)}>Modifier</button>
      </PageHead>

      <section className="rounded-xl bg-brand p-5 text-white sm:p-6">
        <p className="text-sm font-semibold text-white/80">Lien à envoyer aux élèves</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
          <span className="min-w-0 [overflow-wrap:anywhere] text-xl font-extrabold tracking-tight sm:text-2xl">{link.replace(/^https?:\/\//, "").split("/").map((x, i) => <span key={i}>{i ? <>/<wbr /></> : null}{x}</span>)}</span>
          <span className="flex flex-wrap gap-2">
            <button className="btn bg-white text-brand hover:bg-brand-50" onClick={() => { navigator.clipboard?.writeText(link); flash("Lien copié"); }}><ICopy className="h-4 w-4" /> Copier</button>
            <a className="btn border-white/50 hover:bg-white/10" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${s.name} : envoyez votre photo d'identité ici ${link}`)}`}><IChat className="h-4 w-4" /> WhatsApp</a>
            <a className="btn border-white/50 hover:bg-white/10" target="_blank" rel="noreferrer" href={`/${s.slug}`}><IExternal className="h-4 w-4" /> Ouvrir</a>
          </span>
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Panel title="Demandes" action={mine.length ? <Link className="text-sm font-semibold text-brand hover:underline" href={`/admin/demandes?statut=all&ecole=${s.id}`}>Voir les {mine.length}</Link> : null}>
          {mine.length ? (
            <ul className="divide-y divide-line">
              {mine.slice(0, 8).map((r) => (
                <li key={r.id}><button onClick={() => open(r.id, mine.map((x) => x.id))} className="flex w-full items-center gap-4 px-5 py-2.5 text-left transition-colors hover:bg-paper">
                  <Photo r={r} className="w-9 rounded" /><span className="min-w-0 flex-1"><b className="block truncate">{r.last_name} {r.first_name}</b><span className="block text-sm text-muted">{when(r.created_at)}</span></span><Badge status={r.status} />
                </button></li>
              ))}
            </ul>
          ) : <Empty I={ISchool} title="Aucune photo reçue">Envoie le lien ci-dessus aux élèves pour recevoir les premières.</Empty>}
        </Panel>

        <Panel title="Argent" action={<button className="btn btn-ghost btn-sm" onClick={() => setPay(true)}><IPlus className="h-4 w-4" /> Versement</button>}>
          <div className="p-5">
            <p className="text-muted">{due < 0 ? "Avance de l'école" : "Reste à recevoir"}</p>
            <p className="text-3xl font-extrabold tracking-tight">{fcfa(Math.abs(due))}</p>
            <div role="meter" aria-label="Part déjà versée" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share} className="mt-4 h-2 overflow-hidden rounded-full bg-brand/15"><span className="block h-full rounded-full bg-brand transition-[width] duration-700 ease-out" style={{ width: `${share}%` }} /></div>
            <p className="mt-2 text-sm text-muted">{fcfa(s.paid)} versés sur {fcfa(s.billed)}, pour {plural(s.billed_students, "élève")}</p>
          </div>
          {paid.length ? <div className="border-t border-line"><PaymentList list={paid} /></div> : null}
        </Panel>
      </div>

      <Sheet open={edit} onClose={() => setEdit(false)} title="Modifier l'école">
        <SchoolForm draft={s} submit="Enregistrer" onCancel={() => setEdit(false)}
          onSave={async (d) => {
            const r = await api(`/api/admin/schools/${s.id}`, "PUT", d);
            if (r.error) return flash(r.error);
            await load();
            setEdit(false);
            flash("École mise à jour");
          }}
          onDelete={s.total || paid.length ? undefined : async () => {
            if (!(await ask({ title: `Supprimer ${s.name} ?`, body: "Son lien ne marchera plus.", action: "Supprimer" }))) return;
            const r = await api(`/api/admin/schools/${s.id}`, "DELETE");
            if (r.error) return flash(r.error);
            router.push("/admin/ecoles");
            await load();
            flash("École supprimée");
          }} />
      </Sheet>
      <Sheet open={pay} onClose={() => setPay(false)} title="Versement reçu" width={440}><PaymentForm schoolId={s.id} done={() => setPay(false)} /></Sheet>
    </>
  );
}
