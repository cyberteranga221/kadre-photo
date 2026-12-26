"use client";

import { useEffect, useState } from "react";
import { ICheck, ICopy, IPlus, ITrash } from "@/components/Icons";
import { F, api, fcfa, plural, when, type Payment, type School } from "./shared";

type Draft = Pick<School, "name" | "copies" | "price_fcfa" | "online_payment" | "accepting" | "message">;
const EMPTY: Draft = { name: "", copies: 2, price_fcfa: 500, online_payment: false, accepting: true, message: "" };
type Props = { schools: School[]; payments: Payment[]; reload: () => Promise<void>; flash: (m: string) => void; onSee: (id: string) => void };

export default function Schools({ schools, payments, reload, flash, onSee }: Props) {
  const [edit, setEdit] = useState<string | null>(null); // id, ou "new"
  const due = schools.reduce((n, s) => n + s.billed - s.paid, 0);
  const paid = schools.reduce((n, s) => n + s.paid, 0);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Écoles</h1>
          <p className="mt-1 text-muted">Reste à recevoir <b className="text-ink">{fcfa(due)}</b>, déjà reçu <b className="text-ink">{fcfa(paid)}</b>.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEdit("new")}><IPlus /> Ajouter une école</button>
      </div>

      {edit === "new" ? (
        <div className="box mt-6 p-5">
          <h2 className="mb-5 text-lg font-extrabold">Nouvelle école</h2>
          <SchoolForm draft={EMPTY} submit="Créer le lien" onCancel={() => setEdit(null)} onSave={async (d) => {
            const r = await api("/api/admin/schools", "POST", d);
            if (r.error) return flash(r.error);
            await reload();
            setEdit(null);
            flash("École ajoutée, son lien est prêt");
          }} />
        </div>
      ) : null}

      {!schools.length && edit !== "new" ? (
        <p className="mt-10 text-muted">Aucune école pour l&apos;instant. Ajoute la première pour obtenir son lien à partager.</p>
      ) : null}

      <ul className="mt-6 space-y-5">
        {schools.map((s) => (
          <SchoolCard key={s.id} s={s} payments={payments.filter((p) => p.school_id === s.id)} editing={edit === s.id}
            setEditing={(v) => setEdit(v ? s.id : null)} {...{ reload, flash, onSee }} />
        ))}
      </ul>
    </main>
  );
}

function SchoolCard({ s, payments, editing, setEditing, reload, flash, onSee }: {
  s: School; payments: Payment[]; editing: boolean; setEditing: (v: boolean) => void;
} & Pick<Props, "reload" | "flash" | "onSee">) {
  const [origin, setOrigin] = useState("");
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const link = `${origin}/${s.slug}`;
  const due = s.billed - s.paid;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(/\s/g, ""));
    if (!Number.isInteger(n) || n < 1) return flash("Entre un montant en francs, sans virgule.");
    setBusy(true);
    const r = await api(`/api/admin/schools/${s.id}/payments`, "POST", { amount_fcfa: n, note });
    setBusy(false);
    if (r.error) return flash(r.error);
    await reload();
    setPaying(false);
    setAmount("");
    setNote("");
    flash("Versement enregistré");
  }

  return (
    <li className="box overflow-hidden">
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold tracking-tight">{s.name}</h2>
            <p className="mt-0.5 text-muted">
              {plural(s.copies, "photo")} par élève. {s.online_payment ? `L'élève paie ${fcfa(s.price_fcfa)} par Wave.` : `L'école te paie ${fcfa(s.price_fcfa)} par élève.`}
              {s.accepting ? "" : " "}{s.accepting ? null : <b className="text-danger">Envois fermés.</b>}
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(!editing)}>{editing ? "Fermer" : "Modifier"}</button>
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-lg bg-paper p-3 pl-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="min-w-0 break-all font-semibold">{link.replace(/^https?:\/\//, "")}</span>
          <span className="flex shrink-0 gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(link); flash("Lien copié"); }}><ICopy className="h-4 w-4" /> Copier</button>
            <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(`${s.name} : envoyez votre photo d'identité ici ${link}`)}`}>Partager sur WhatsApp</a>
          </span>
        </div>

        {editing ? (
          <div className="mt-5 border-t border-line pt-5">
            <SchoolForm draft={s} submit="Enregistrer" onCancel={() => setEditing(false)}
              onSave={async (d) => {
                const r = await api(`/api/admin/schools/${s.id}`, "PUT", d);
                if (r.error) return flash(r.error);
                await reload();
                setEditing(false);
                flash("École mise à jour");
              }}
              onDelete={s.total || payments.length ? undefined : async () => {
                if (!confirm(`Supprimer ${s.name} ? Son lien ne marchera plus.`)) return;
                const r = await api(`/api/admin/schools/${s.id}`, "DELETE");
                if (r.error) return flash(r.error);
                await reload();
                flash("École supprimée");
              }} />
          </div>
        ) : null}
      </div>

      <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
        <Fig k="Demandes reçues" v={s.total} sub={s.pending ? `${s.pending} à vérifier` : undefined} onClick={s.total ? () => onSee(s.id) : undefined} />
        <Fig k="Total dû" v={fcfa(s.billed)} sub={plural(s.billed_students, "élève")} />
        <Fig k="Déjà versé" v={fcfa(s.paid)} />
        <Fig k={due < 0 ? "Avance de l'école" : "Reste à recevoir"} v={fcfa(Math.abs(due))} strong={due > 0} />
      </dl>

      <div className="border-t border-line p-5">
        {payments.length ? (
          <ul className="mb-4 divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0"><b className="tabular-nums">{fcfa(p.amount_fcfa)}</b> <span className="text-sm text-muted">reçu le {when(p.created_at)}{p.note ? `, ${p.note}` : ""}</span></span>
                <button aria-label={`Supprimer le versement de ${fcfa(p.amount_fcfa)}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-paper hover:text-danger"
                  onClick={async () => {
                    if (!confirm(`Supprimer ce versement de ${fcfa(p.amount_fcfa)} ?`)) return;
                    const r = await api(`/api/admin/payments/${p.id}`, "DELETE");
                    if (r.error) return flash(r.error);
                    await reload();
                    flash("Versement supprimé");
                  }}><ITrash className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        ) : null}
        {paying ? (
          <form onSubmit={pay} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <F label="Montant reçu (FCFA)"><input className="field" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={due > 0 ? String(due) : ""} autoFocus /></F>
            <F label="Note (facultatif)"><input className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Espèces, Wave…" /></F>
            <span className="flex gap-2">
              <button className="btn btn-primary" disabled={busy}>Enregistrer</button>
              <button type="button" className="btn btn-ghost" onClick={() => setPaying(false)}>Annuler</button>
            </span>
          </form>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={() => setPaying(true)}>Noter un versement reçu</button>
        )}
      </div>
    </li>
  );
}

function Fig({ k, v, sub, strong, onClick }: { k: string; v: React.ReactNode; sub?: string; strong?: boolean; onClick?: () => void }) {
  return (
    <div className="border-line p-4 pl-5 odd:border-r max-sm:[&:nth-child(-n+2)]:border-b sm:border-r sm:last:border-r-0">
      <dt className="text-sm text-muted">{k}</dt>
      <dd className={`mt-0.5 text-xl font-extrabold tabular-nums ${strong ? "text-brand" : ""}`}>{v}</dd>
      {sub ? <dd className="text-sm text-muted">{sub}</dd> : null}
      {onClick ? <dd><button className="text-sm font-semibold text-brand hover:underline" onClick={onClick}>Voir les demandes</button></dd> : null}
    </div>
  );
}

function SchoolForm({ draft, submit, onSave, onCancel, onDelete }: {
  draft: Draft; submit: string; onSave: (d: Draft) => Promise<void>; onCancel: () => void; onDelete?: () => void;
}) {
  const [d, setD] = useState<Draft>({
    name: draft.name, copies: draft.copies, price_fcfa: draft.price_fcfa,
    online_payment: draft.online_payment, accepting: draft.accepting, message: draft.message,
  });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD({ ...d, [k]: v });
  return (
    <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSave(d); setBusy(false); }}>
      <F label="Nom de l'école"><input className="field" required minLength={2} maxLength={80} value={d.name} onChange={(e) => set("name", e.target.value)} /></F>
      <div className="grid gap-5 sm:grid-cols-2">
        <F label="Photos par élève"><input className="field" type="number" required min={1} max={30} value={d.copies || ""} onChange={(e) => set("copies", Number(e.target.value))} /></F>
        <F label={d.online_payment ? "Prix payé par l'élève (FCFA)" : "Ce que l'école te paie par élève (FCFA)"}
          hint={d.online_payment ? "Affiché à l'élève." : `Soit ${fcfa(Math.round(d.price_fcfa / (d.copies || 1)))} la photo. L'élève ne voit jamais ce montant.`}>
          <input className="field" type="number" required min={0} max={100000} value={d.price_fcfa} onChange={(e) => set("price_fcfa", Number(e.target.value))} />
        </F>
      </div>
      <fieldset>
        <legend className="label">Qui encaisse l&apos;élève ?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([[false, "L'école", "L'élève paie à l'école, puis l'école te paie."], [true, "Toi, par Wave", "L'élève paie en ligne et joint son reçu."]] as const).map(([v, t, h]) => (
            <label key={t} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${d.online_payment === v ? "border-brand bg-brand-50" : "border-line"}`}>
              <input type="radio" name="pay" className="mt-1 h-4 w-4 accent-brand" checked={d.online_payment === v} onChange={() => set("online_payment", v)} />
              <span><b className="block">{t}</b><span className="text-sm text-muted">{h}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <F label="Message aux élèves (facultatif)"><textarea className="field min-h-20" maxLength={500} value={d.message} onChange={(e) => set("message", e.target.value)} placeholder="Distribution des photos jeudi à 10 h au secrétariat." /></F>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="peer sr-only" checked={d.accepting} onChange={(e) => set("accepting", e.target.checked)} />
        <span className="switch peer-focus-visible:ring-3 peer-focus-visible:ring-brand/40" data-on={d.accepting} />
        <span className="font-semibold">{d.accepting ? "Les élèves peuvent envoyer leur photo" : "Les envois sont fermés"}</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" disabled={busy}><ICheck /> {submit}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Annuler</button>
        {onDelete ? <button type="button" className="btn text-danger hover:bg-danger-50 sm:ml-auto" onClick={onDelete}><ITrash className="h-4 w-4" /> Supprimer l&apos;école</button> : null}
      </div>
    </form>
  );
}
