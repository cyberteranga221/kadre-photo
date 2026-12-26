"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { ILock } from "@/components/Icons";

export default function Login() {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    fetch("/api/admin/setup").then((r) => r.json()).then((d) => d.needsSetup && router.replace("/admin/setup")).catch(() => {});
  }, [router]);

  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const password = new FormData(e.currentTarget).get("password");
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) return router.replace("/admin");
    if (d.setup) return router.replace("/admin/setup");
    setErr(d.error || "Erreur");
  }

  return (
    <AuthShell title="Espace admin" sub="Entre ton mot de passe pour continuer.">
      <form onSubmit={go} className="space-y-4">
        <div>
          <label className="label" htmlFor="password">Mot de passe</label>
          <div className="relative">
            <ILock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="password" name="password" type={show ? "text" : "password"} className="field pl-11 pr-20" autoComplete="current-password" required autoFocus aria-invalid={err ? true : undefined} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-muted hover:bg-paper">
              {show ? "Masquer" : "Afficher"}
            </button>
          </div>
        </div>
        <button className="btn btn-primary w-full py-3.5" disabled={busy}>{busy ? <><span className="spinner" /> Connexion…</> : "Se connecter"}</button>
        {err ? <p className="err animate-fade text-center">{err}</p> : null}
      </form>
    </AuthShell>
  );
}
