"use client";

import { useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import Backdrop from "@/components/Backdrop";
import { ICheck, ISearch, IX } from "@/components/Icons";

type Res = { status: string; first_name: string; class_name: string; reject_reason: string | null };

const STAGES = ["Envoyée", "Paiement validé", "Imprimée"];
const LEVEL: Record<string, number> = { pending: 0, approved: 1, printed: 2, rejected: -1 };
const TEXT: Record<string, string> = {
  pending: "On vérifie ton paiement Wave. Reviens un peu plus tard.",
  approved: "Paiement validé ! Ta photo part à l'impression.",
  printed: "Tes photos sont imprimées, tu peux les récupérer.",
  rejected: "Ta demande a été refusée.",
};

export default function Suivi() {
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setRes(null);
    const fd = new FormData(e.currentTarget);
    const r = await fetch("/api/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: fd.get("ref"), phone: fd.get("phone") }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) return setErr(d.error || "Erreur de connexion.");
    setRes(d);
  }

  const lvl = res ? LEVEL[res.status] ?? 0 : 0;

  return (
    <main className="min-h-dvh">
      <section className="relative isolate overflow-hidden bg-night pb-28 text-white">
        <Backdrop />
        <div className="relative mx-auto max-w-md px-5">
          <header className="py-5"><Link href="/"><Logo light /></Link></header>
          <h1 className="animate-rise mt-6 text-3xl font-extrabold tracking-tight">Suivre ma demande</h1>
          <p className="animate-rise mt-1 text-white/60" style={{ animationDelay: ".08s" }}>Entre ton code de suivi et ton numéro de téléphone.</p>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-16 max-w-md px-4 pb-16">
        <form onSubmit={go} className="panel animate-rise space-y-4 p-6" style={{ animationDelay: ".12s" }}>
          <div>
            <label className="label" htmlFor="ref">Code de suivi</label>
            <input id="ref" name="ref" className="field font-mono text-lg uppercase tracking-[.15em]" placeholder="PM-XXXXX" required maxLength={12} />
          </div>
          <div>
            <label className="label" htmlFor="phone">Téléphone</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" className="field" placeholder="77 123 45 67" required maxLength={20} />
          </div>
          <button className="btn btn-primary w-full py-3.5" disabled={busy}>
            {busy ? <><span className="spinner" /> Recherche…</> : <><ISearch className="h-4 w-4" /> Voir le statut</>}
          </button>
          {err ? <p className="err animate-fade text-center">{err}</p> : null}
        </form>

        {res ? (
          <div className="panel animate-pop mt-5 p-6">
            <p className="text-sm text-muted">Bonjour</p>
            <p className="text-xl font-extrabold">{res.first_name}{res.class_name ? <span className="font-medium text-muted"> · {res.class_name}</span> : null}</p>

            {res.status === "rejected" ? (
              <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[#fbe9e5] p-4 text-danger">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-danger text-white"><IX className="h-4 w-4" /></span>
                <div>
                  <p className="font-bold">{TEXT.rejected}</p>
                  {res.reject_reason ? <p className="mt-0.5 text-sm">Motif : {res.reject_reason}</p> : null}
                </div>
              </div>
            ) : (
              <>
                <ol className="relative mt-6 grid grid-cols-3">
                  <div className="absolute left-[16.6%] right-[16.6%] top-4 h-1 rounded-full bg-line" />
                  <div className="absolute left-[16.6%] top-4 h-1 rounded-full bg-gradient-to-r from-brand to-mint transition-all duration-1000" style={{ width: `${lvl * 33.4}%` }} />
                  {STAGES.map((t, i) => (
                    <li key={t} className="relative flex flex-col items-center gap-2 text-center">
                      <span className={`grid h-9 w-9 place-items-center rounded-full text-sm font-bold transition ${i <= lvl ? "bg-brand text-white shadow-lg shadow-brand/30" : "bg-white text-muted ring-1 ring-line"} ${i === lvl ? "animate-pop" : ""}`}
                        style={{ animationDelay: `${i * 0.15}s` }}>
                        {i <= lvl ? <ICheck className="h-4 w-4" /> : i + 1}
                      </span>
                      <span className={`text-xs font-semibold ${i <= lvl ? "text-ink" : "text-muted"}`}>{t}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 rounded-2xl bg-brand-50 p-4 text-sm font-semibold text-brand">{TEXT[res.status]}</p>
              </>
            )}
          </div>
        ) : null}
        <p className="mt-8 text-center text-sm">
          <Link href="/" className="font-semibold text-brand hover:underline">← Retour à l&apos;accueil</Link>
        </p>
      </div>
    </main>
  );
}
