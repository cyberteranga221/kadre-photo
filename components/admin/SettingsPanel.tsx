"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IBolt, IChat, IMail, IWallet } from "@/components/Icons";
import ExpressSettings, { type Express } from "./ExpressSettings";
import { useAdmin } from "./store";
import { EASE, PageHead } from "./ui";
import { F, api } from "./shared";

type Settings = { wave_number: string; wave_name: string; wave_link: string; contact_phone: string; notify_email: string; express: Express };
const PARTS = [
  { id: "notifications", t: "Notifications", I: IMail },
  { id: "urgent", t: "Photo urgente", I: IBolt },
  { id: "contact", t: "Contact", I: IChat },
  { id: "wave", t: "Compte Wave", I: IWallet },
];

export default function SettingsPanel() {
  const { flash } = useAdmin();
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [at, setAt] = useState("notifications");
  const keep = (x: Settings) => { setS(x); setSaved(JSON.stringify(x)); };
  useEffect(() => {
    api<{ settings: Settings }>("/api/admin/settings").then((r) => (r.data ? keep(r.data.settings) : flash(r.error!)));
  }, [flash]);
  const ready = !!s;
  useEffect(() => {
    if (!ready) return;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const o = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setAt(e.target.id)), { rootMargin: "-15% 0px -70% 0px" });
    PARTS.forEach((p) => o.observe(document.getElementById(p.id)!));
    return () => o.disconnect();
  }, [ready]);
  const dirty = !!s && JSON.stringify(s) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [dirty]);

  if (!s) return <><PageHead title="Réglages" /><div className="skeleton h-96 rounded-xl" /></>;
  const field = (k: Exclude<keyof Settings, "express">, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className="field" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} {...more} />
  );
  const part = "box scroll-mt-20 p-5 sm:p-7 lg:scroll-mt-9";
  return (
    <>
      <PageHead title="Réglages" />
      <form className="grid items-start gap-6 lg:grid-cols-[210px_minmax(0,720px)]" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await api<{ settings: Settings }>("/api/admin/settings", "PUT", s);
        setBusy(false);
        if (!r.data) return flash(r.error!);
        keep(r.data.settings);
        flash("Réglages enregistrés");
      }}>
        <nav aria-label="Réglages" className="sticky top-9 hidden lg:block">
          <ul className="space-y-1">
            {PARTS.map(({ id, t, I }) => (
              <li key={id}><a href={`#${id}`} aria-current={at === id || undefined} onClick={(e) => { e.preventDefault(); document.getElementById(id)!.scrollIntoView({ behavior: "smooth" }); }}
                className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 font-semibold transition-colors ${at === id ? "text-brand" : "text-muted hover:text-ink"}`}>
                {at === id ? <motion.span layoutId="setting" className="absolute inset-0 rounded-lg bg-brand/8" transition={{ duration: 0.25, ease: EASE }} /> : null}
                <I className="relative h-5 w-5" /><span className="relative">{t}</span>
              </a></li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6 lg:pb-[45vh]">
          <section id="notifications" className={`${part} space-y-5`}>
            <h2 className="text-xl font-extrabold tracking-tight">Notifications</h2>
            <F label="Ton adresse e-mail" hint="Un e-mail à chaque photo urgente. Pour les écoles, un seul e-mail jusqu'à ta prochaine visite ici.">
              {field("notify_email", { type: "email", autoComplete: "email", maxLength: 120 })}
            </F>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-ghost btn-sm" disabled={testing || dirty || !s.notify_email} onClick={async () => {
                setTesting(true);
                const r = await api("/api/admin/notify-test", "POST");
                setTesting(false);
                flash(r.error || "E-mail envoyé. Regarde aussi dans les spams.");
              }}>{testing ? "Envoi en cours" : "Envoyer un e-mail d'essai"}</button>
              {dirty && s.notify_email ? <span className="text-sm text-muted">Enregistre d&apos;abord pour faire un essai.</span> : null}
            </div>
          </section>
          <section id="urgent" className={part}><ExpressSettings x={s.express} set={(express) => setS({ ...s, express })} /></section>
          <section id="contact" className={`${part} space-y-5`}>
            <h2 className="text-xl font-extrabold tracking-tight">Contact pour les écoles</h2>
            <F label="Ton numéro WhatsApp" hint="Affiché à tous sur la page d'accueil, pour les écoles intéressées. Laisse vide pour ne rien afficher.">
              {field("contact_phone", { type: "tel", placeholder: "77 123 45 67", maxLength: 25 })}
            </F>
          </section>
          <section id="wave" className={`${part} space-y-5`}>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">Compte Wave</h2>
              <p className="mt-1 text-muted">Utilisé pour les photos urgentes et les écoles où l&apos;élève paie en ligne.</p>
            </div>
            <F label="Lien de paiement Wave Business">{field("wave_link", { placeholder: "https://pay.wave.com/m/...", maxLength: 300 })}</F>
            <div className="grid gap-5 sm:grid-cols-2">
              <F label="Nom affiché du compte">{field("wave_name", { maxLength: 60 })}</F>
              <F label="Numéro Wave (facultatif)">{field("wave_number", { type: "tel", maxLength: 30 })}</F>
            </div>
          </section>
          <AnimatePresence>
            {dirty ? (
              <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}
                className="sticky bottom-20 z-20 flex items-center justify-between gap-3 rounded-xl bg-ink p-3 pl-5 text-white shadow-2xl lg:bottom-6">
                <span className="font-semibold max-sm:text-sm">Modifications non enregistrées</span>
                <span className="flex gap-2">
                  <button type="button" className="btn btn-sm hover:bg-white/10" onClick={() => setS(JSON.parse(saved))}>Annuler</button>
                  <button className="btn btn-sm bg-white text-ink" disabled={busy}>Enregistrer</button>
                </span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </form>
    </>
  );
}
