"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";

export default function Setup() {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState("");

  useEffect(() => {
    fetch("/api/admin/setup").then((r) => r.json()).then((d) => !d.needsSetup && router.replace("/admin/login")).catch(() => {});
  }, [router]);

  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (fd.get("password") !== fd.get("password2")) return setErr("Les deux mots de passe ne sont pas identiques.");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/admin/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: fd.get("code"), password: fd.get("password") }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) return router.replace("/admin");
    setErr(d.error || "Erreur");
  }

  const strength = Math.min(4, [pw.length >= 10, /[A-Z]/.test(pw) && /[a-z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length);

  return (
    <AuthShell title="Créer le compte admin" sub="À faire une seule fois">
      <form onSubmit={go} className="space-y-4">
        <div>
          <label className="label" htmlFor="code">Code d&apos;installation</label>
          <input id="code" name="code" className="field font-mono uppercase tracking-wider" required autoComplete="off" />
        </div>
        <div>
          <label className="label" htmlFor="password">Mot de passe (10 caractères min.)</label>
          <input id="password" name="password" type="password" minLength={10} className="field" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} />
          <div className="mt-2 grid grid-cols-4 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-1.5 rounded-full transition-colors duration-300 ${i < strength ? ["bg-danger", "bg-sun", "bg-mint", "bg-brand"][strength - 1] : "bg-line"}`} />
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="password2">Confirme le mot de passe</label>
          <input id="password2" name="password2" type="password" minLength={10} className="field" autoComplete="new-password" required />
        </div>
        <button className="btn btn-primary w-full py-3.5" disabled={busy}>{busy ? <><span className="spinner" /> Création…</> : "Créer et entrer"}</button>
        {err ? <p className="err animate-fade text-center">{err}</p> : null}
      </form>
    </AuthShell>
  );
}
