"use client";

import { useEffect, useState } from "react";
import ExpressSettings, { type Express } from "./ExpressSettings";
import { F, api } from "./shared";

type Settings = { wave_number: string; wave_name: string; wave_link: string; contact_phone: string; notify_email: string; express: Express };

export default function SettingsPanel({ flash }: { flash: (m: string) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const keep = (x: Settings) => { setS(x); setSaved(JSON.stringify(x)); };
  useEffect(() => {
    api<{ settings: Settings }>("/api/admin/settings").then((r) => (r.data ? keep(r.data.settings) : flash(r.error!)));
  }, [flash]);
  if (!s) return <main className="mx-auto max-w-2xl px-4 py-8"><div className="skeleton h-72 rounded-lg" /></main>;
  const dirty = JSON.stringify(s) !== saved;
  const field = (k: Exclude<keyof Settings, "express">, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className="field" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} {...more} />
  );
  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 md:py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Réglages</h1>
      <form className="mt-8 space-y-12" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await api<{ settings: Settings }>("/api/admin/settings", "PUT", s);
        setBusy(false);
        if (!r.data) return flash(r.error!);
        keep(r.data.settings);
        flash("Réglages enregistrés");
      }}>
        <section className="space-y-5">
          <h2 className="text-xl font-extrabold">Notifications</h2>
          <F label="Ton adresse e-mail" hint="Un e-mail à chaque photo urgente. Pour les écoles, un seul e-mail jusqu'à ta prochaine visite ici.">
            {field("notify_email", { type: "email", autoComplete: "email", maxLength: 120 })}
          </F>
          <button type="button" className="btn btn-ghost btn-sm" disabled={testing || dirty || !s.notify_email} onClick={async () => {
            setTesting(true);
            const r = await api("/api/admin/notify-test", "POST");
            setTesting(false);
            flash(r.error || "E-mail envoyé. Regarde aussi dans les spams.");
          }}>{testing ? "Envoi en cours" : "Envoyer un e-mail d'essai"}</button>
          {dirty && s.notify_email ? <p className="text-sm text-muted">Enregistre d&apos;abord pour faire un essai.</p> : null}
        </section>
        <ExpressSettings x={s.express} set={(express) => setS({ ...s, express })} />
        <section className="space-y-5">
          <h2 className="text-xl font-extrabold">Contact pour les écoles</h2>
          <F label="Ton numéro WhatsApp" hint="Affiché à tous sur la page d'accueil, pour les écoles intéressées. Laisse vide pour ne rien afficher.">
            {field("contact_phone", { type: "tel", placeholder: "77 123 45 67", maxLength: 25 })}
          </F>
        </section>
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-extrabold">Compte Wave</h2>
            <p className="mt-1 text-muted">Utilisé pour les photos urgentes et les écoles où l&apos;élève paie en ligne.</p>
          </div>
          <F label="Lien de paiement Wave Business">{field("wave_link", { placeholder: "https://pay.wave.com/m/...", maxLength: 300 })}</F>
          <div className="grid gap-5 sm:grid-cols-2">
            <F label="Nom affiché du compte">{field("wave_name", { maxLength: 60 })}</F>
            <F label="Numéro Wave (facultatif)">{field("wave_number", { type: "tel", maxLength: 30 })}</F>
          </div>
        </section>
        <div className="sticky bottom-0 -mx-4 border-t border-line bg-paper px-4 py-4 sm:-mx-6 sm:px-6"><button className="btn btn-primary" disabled={busy || !dirty}>Enregistrer</button></div>
      </form>
    </main>
  );
}
