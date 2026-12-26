"use client";

import { useEffect, useState } from "react";
import { F, api } from "./shared";

type Settings = { wave_number: string; wave_name: string; wave_link: string; contact_phone: string };

export default function SettingsPanel({ flash }: { flash: (m: string) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const keep = (x: Settings) => { setS(x); setSaved(JSON.stringify(x)); };
  useEffect(() => {
    api<{ settings: Settings }>("/api/admin/settings").then((r) => (r.data ? keep(r.data.settings) : flash(r.error!)));
  }, [flash]);
  if (!s) return <main className="mx-auto max-w-2xl px-4 py-8"><div className="skeleton h-72 rounded-lg" /></main>;
  const field = (k: keyof Settings, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className="field" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} {...more} />
  );
  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 md:py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Réglages</h1>
      <form className="mt-8 space-y-10" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await api<{ settings: Settings }>("/api/admin/settings", "PUT", s);
        setBusy(false);
        if (!r.data) return flash(r.error!);
        keep(r.data.settings);
        flash("Réglages enregistrés");
      }}>
        <section className="space-y-5">
          <h2 className="text-xl font-extrabold">Contact pour les écoles</h2>
          <F label="Ton numéro WhatsApp" hint="Affiché à tous sur la page d'accueil, pour les écoles intéressées. Laisse vide pour ne rien afficher.">
            {field("contact_phone", { type: "tel", placeholder: "77 123 45 67", maxLength: 25 })}
          </F>
        </section>
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-extrabold">Compte Wave</h2>
            <p className="mt-1 text-muted">Utilisé seulement pour les écoles où l&apos;élève paie en ligne.</p>
          </div>
          <F label="Lien de paiement Wave Business">{field("wave_link", { placeholder: "https://pay.wave.com/m/...", maxLength: 300 })}</F>
          <div className="grid gap-5 sm:grid-cols-2">
            <F label="Nom affiché du compte">{field("wave_name", { maxLength: 60 })}</F>
            <F label="Numéro Wave (facultatif)">{field("wave_number", { type: "tel", maxLength: 30 })}</F>
          </div>
        </section>
        <button className="btn btn-primary" disabled={busy || JSON.stringify(s) === saved}>Enregistrer</button>
      </form>
    </main>
  );
}
