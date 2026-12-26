"use client";

import { useState } from "react";
import { ITrash } from "@/components/Icons";
import { useAdmin } from "./store";
import { Switch } from "./ui";
import { F, api, fcfa, type School } from "./shared";

export type Draft = Pick<School, "name" | "copies" | "price_fcfa" | "online_payment" | "accepting" | "message">;
export const EMPTY: Draft = { name: "", copies: 2, price_fcfa: 500, online_payment: false, accepting: true, message: "" };

export function SchoolForm({ draft, submit, onSave, onCancel, onDelete }: {
  draft: Draft; submit: string; onSave: (d: Draft) => Promise<void>; onCancel: () => void; onDelete?: () => void;
}) {
  const [d, setD] = useState<Draft>({ name: draft.name, copies: draft.copies, price_fcfa: draft.price_fcfa, online_payment: draft.online_payment, accepting: draft.accepting, message: draft.message });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD({ ...d, [k]: v });
  return (
    <form className="space-y-6" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSave(d); setBusy(false); }}>
      <F label="Nom de l'école"><input className="field" required minLength={2} maxLength={80} value={d.name} onChange={(e) => set("name", e.target.value)} /></F>
      <fieldset>
        <legend className="label">Qui encaisse l&apos;élève ?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([[false, "L'école", "L'élève paie à l'école, puis l'école te paie."], [true, "Toi, par Wave", "L'élève paie en ligne et joint son reçu."]] as const).map(([v, t, h]) => (
            <label key={t} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${d.online_payment === v ? "border-brand bg-brand-50" : "border-line hover:border-muted"}`}>
              <input type="radio" name="pay" className="mt-1 h-4 w-4 accent-brand" checked={d.online_payment === v} onChange={() => set("online_payment", v)} />
              <span><b className="block">{t}</b><span className="text-sm text-muted">{h}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-[8rem_1fr]">
        <F label="Photos par élève"><input className="field" type="number" required min={1} max={30} value={d.copies || ""} onChange={(e) => set("copies", Number(e.target.value))} /></F>
        <F label={d.online_payment ? "Prix payé par l'élève (FCFA)" : "Ce que l'école te paie par élève (FCFA)"}
          hint={d.online_payment ? "Affiché à l'élève." : `Soit ${fcfa(Math.round(d.price_fcfa / (d.copies || 1)))} la photo. L'élève ne voit jamais ce montant.`}>
          <input className="field" type="number" required min={0} max={100000} value={d.price_fcfa} onChange={(e) => set("price_fcfa", Number(e.target.value))} />
        </F>
      </div>
      <F label="Message aux élèves (facultatif)"><textarea className="field min-h-24" maxLength={500} value={d.message} onChange={(e) => set("message", e.target.value)} placeholder="Distribution des photos jeudi à 10 h au secrétariat." /></F>
      <Switch on={d.accepting} set={(v) => set("accepting", v)}>{d.accepting ? "Les élèves peuvent envoyer leur photo" : "Les envois sont fermés"}</Switch>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
        <button className="btn btn-primary" disabled={busy}>{submit}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Annuler</button>
        {onDelete ? <button type="button" className="btn text-danger hover:bg-danger-50 sm:ml-auto" onClick={onDelete}><ITrash className="h-4 w-4" /> Supprimer l&apos;école</button> : null}
      </div>
    </form>
  );
}

/** Noter un versement reçu d'une école. */
export function PaymentForm({ schoolId, done }: { schoolId?: string; done: () => void }) {
  const { schools, load, flash } = useAdmin();
  const [id, setId] = useState(schoolId || schools[0]?.id || "");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const s = schools.find((x) => x.id === id);
  const due = s ? s.billed - s.paid : 0;
  return (
    <form className="space-y-5" onSubmit={async (e) => {
      e.preventDefault();
      const n = Number(amount.replace(/\s/g, ""));
      if (!Number.isInteger(n) || n < 1) return flash("Entre un montant en francs, sans virgule.");
      setBusy(true);
      const r = await api(`/api/admin/schools/${id}/payments`, "POST", { amount_fcfa: n, note });
      setBusy(false);
      if (r.error) return flash(r.error);
      await load();
      flash("Versement enregistré");
      done();
    }}>
      {schoolId ? null : <F label="École"><select className="field" value={id} onChange={(e) => setId(e.target.value)}>{schools.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>}
      <div>
        <F label="Montant reçu (FCFA)"><input className="field text-xl font-bold" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></F>
        {due > 0 ? <button type="button" className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={() => setAmount(String(due))}>Tout le reste dû : {fcfa(due)}</button> : null}
      </div>
      <F label="Note (facultatif)"><input className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Espèces, Wave…" /></F>
      <div className="flex gap-2"><button className="btn btn-primary" disabled={busy}>Enregistrer</button><button type="button" className="btn btn-ghost" onClick={done}>Annuler</button></div>
    </form>
  );
}
