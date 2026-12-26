"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { ICheck } from "@/components/Icons";

type Res = { status: string; first_name: string; school: string | null; kind: string; pickup: boolean; reject_reason: string | null };

const STAGES = [
  { t: "Demande reçue", d: "Votre photo va être contrôlée." },
  { t: "Photo validée", d: "Elle part à l'impression." },
  { t: "Photos imprimées", d: "Vous pouvez les récupérer auprès de votre école." },
];
const EXPRESS = (pickup: boolean) => [
  ...STAGES.slice(0, 2),
  { t: "Photos imprimées", d: pickup ? "Elles sont prêtes, vous pouvez venir les retirer." : "Nous vous appelons pour la livraison." },
  { t: pickup ? "Photos retirées" : "Photos livrées", d: "Merci pour votre confiance." },
];
const LEVEL: Record<string, number> = { pending: 0, approved: 1, printed: 2, delivered: 3 };

export default function Suivi() {
  const [ref, setRef] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setRef(new URLSearchParams(location.search).get("code")?.slice(0, 12) || ""), []);

  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setRes(null);
    const phone = new FormData(e.currentTarget).get("phone");
    const r = await fetch("/api/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, phone }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) return setErr(d.error || "Connexion impossible. Réessayez.");
    setRes(d);
  }

  const express = res?.kind === "express";
  const stages = res && express ? EXPRESS(res.pickup) : STAGES;
  const lvl = res ? LEVEL[res.status] ?? 0 : 0;

  return (
    <Shell follow={false}>
      <section className="bg-brand text-white">
        <div className="mx-auto max-w-2xl px-4 pb-8 pt-4 sm:px-6 sm:pt-8">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Suivre ma demande</h1>
          <p className="mt-2 text-lg text-white/85">Entrez votre code de suivi et le numéro donné à l&apos;envoi.</p>
        </div>
      </section>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <form onSubmit={go} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="ref">Code de suivi</label>
              <input id="ref" className="field uppercase" placeholder="SP-XXXXX" required maxLength={12} autoComplete="off" value={ref} onChange={(e) => setRef(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="phone">Téléphone</label>
              <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className="field" placeholder="77 123 45 67" required maxLength={20} />
            </div>
          </div>
          <button className="btn btn-primary w-full sm:w-auto" disabled={busy}>
            {busy ? <><span className="spinner" /> Recherche</> : "Voir ma demande"}
          </button>
          {err ? <p role="alert" className="err">{err}</p> : null}
        </form>

        {res ? (
          <div className="animate-fade mt-10 border-t border-line pt-8" role="status">
            <h2 className="text-2xl font-extrabold tracking-tight">{res.first_name}</h2>
            {res.school || express ? <p className="text-muted">{res.school ?? "Photo urgente"}</p> : null}
            {res.status === "rejected" ? (
              <div className="mt-5 rounded-lg bg-danger-50 p-4 text-danger">
                <p className="font-bold">Votre demande a été refusée</p>
                {res.reject_reason ? <p className="mt-1">Motif : {res.reject_reason}</p> : null}
                <p className="mt-1">{express ? "Contactez-nous si vous avez déjà payé." : "Vous pouvez envoyer une nouvelle photo avec le lien de votre école."}</p>
              </div>
            ) : (
              <ol className="mt-6">
                {stages.map(({ t, d }, i) => {
                  const on = i <= lvl;
                  return (
                    <li key={t} className="relative flex gap-4 pb-7 last:pb-0" aria-current={i === lvl ? "step" : undefined}>
                      {i < stages.length - 1 ? <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${i < lvl ? "bg-brand" : "bg-line"}`} /> : null}
                      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${on ? "bg-brand text-white" : "border-2 border-line"}`}>{on ? <ICheck className="h-4 w-4" /> : null}</span>
                      <div className="pt-1">
                        <div className={on ? "font-bold" : "text-muted"}>{t}</div>
                        {i === lvl ? <div className="text-muted">{d}</div> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
