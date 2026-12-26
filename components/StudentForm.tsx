"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { CropResult } from "./PhotoCropper";
import {
  IArrowLeft, IArrowRight, ICamera, ICheck, ICheckCircle, ICopy, IExternal, IImage, IUser, IWallet,
} from "./Icons";

const PhotoCropper = dynamic(() => import("./PhotoCropper"), {
  ssr: false,
  loading: () => <div className="skeleton aspect-[35/45] w-full max-w-[260px] rounded-2xl" />,
});

type Offer = { copies: number; price: number };
type Props = { settings: { online: boolean; offers: Offer[]; waveNumber: string; waveName: string; waveLink: string } };
type Errors = Record<string, string>;

const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
const NAME_RE = /^[\p{L}][\p{L} '’.-]*$/u;

type StepId = "info" | "photo" | "pay" | "send";
const ALL_STEPS: { id: StepId; t: string; I: typeof IUser }[] = [
  { id: "info", t: "Tes infos", I: IUser },
  { id: "photo", t: "Ta photo", I: ICamera },
  { id: "pay", t: "Paiement", I: IWallet },
  { id: "send", t: "Envoi", I: ICheckCircle },
];

const FIELD_STEP: Record<string, StepId> = {
  copies: "info", first_name: "info", last_name: "info", phone: "info", photo: "photo", receipt: "pay", wave_txn: "pay", consent: "send",
};

async function shrinkImage(file: File, max = 1400, quality = 0.8): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej()), "image/jpeg", quality));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function useObjectUrl(b: Blob | null) {
  const [u, setU] = useState("");
  useEffect(() => {
    if (!b) return setU("");
    const x = URL.createObjectURL(b);
    setU(x);
    return () => URL.revokeObjectURL(x);
  }, [b]);
  return u;
}

/** Envoi avec barre de progression (XHR, pour suivre l'upload). */
function upload(fd: FormData, onProgress: (p: number) => void): Promise<{ status: number; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/submit");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => {
      let data = {};
      try { data = JSON.parse(x.responseText); } catch {}
      resolve({ status: x.status, data });
    };
    x.onerror = () => reject(new Error("network"));
    x.send(fd);
  });
}

export default function StudentForm({ settings }: Props) {
  const { offers, online } = settings;
  // Déjà payé en espèces : l'étape « Paiement » disparaît.
  const steps = useMemo(() => ALL_STEPS.filter((x) => online || x.id !== "pay"), [online]);
  const last = steps.length - 1;
  const [copies, setCopies] = useState(offers[offers.length - 1]?.copies ?? 1);
  const price = offers.find((o) => o.copies === copies)?.price ?? 0;
  const [step, setStep] = useState(0);
  const cur = steps[step].id;
  const stepOf = (id: StepId) => steps.findIndex((x) => x.id === id);
  const [dir, setDir] = useState<"f" | "b">("f");
  const [info, setInfo] = useState({ first_name: "", last_name: "", phone: "" });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [crop, setCrop] = useState<CropResult | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [txn, setTxn] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [shake, setShake] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  const cropUrl = useObjectUrl(crop?.blob ?? null);
  const receiptUrl = useObjectUrl(receipt);

  useEffect(() => {
    import("./PhotoCropper").then((m) => m.preloadDetector());
  }, []);

  function validate(s: StepId): Errors {
    const e: Errors = {};
    if (s === "info") {
      for (const k of ["first_name", "last_name"] as const) {
        const v = info[k].trim();
        if (!v) e[k] = "Champ obligatoire";
        else if (!NAME_RE.test(v)) e[k] = "Lettres uniquement";
      }
      const p = info.phone.replace(/[\s.()-]/g, "");
      if (!p) e.phone = "Champ obligatoire";
      else if (!/^\+?\d{9,15}$/.test(p)) e.phone = "Numéro invalide";
    }
    if (s === "photo" && !crop) e.photo = photoFile ? "Patiente, la photo se prépare…" : "Ajoute ta photo";
    if (s === "pay") {
      if (!receipt) e.receipt = "Ajoute la capture du reçu";
      if (txn.trim().length < 4) e.wave_txn = "Identifiant trop court";
    }
    if (s === "send" && !consent) e.consent = "Coche la case pour continuer";
    return e;
  }

  const scrollTop = () => rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  function next() {
    const e = validate(cur);
    setErrors(e);
    if (Object.keys(e).length) {
      setShake((n) => n + 1);
      return;
    }
    setMsg("");
    setDir("f");
    setStep(step + 1);
    scrollTop();
  }
  function goTo(s: number) {
    setDir(s < step ? "b" : "f");
    setStep(s);
    scrollTop();
  }

  async function submit() {
    const e = validate("send");
    setErrors(e);
    if (Object.keys(e).length) return setShake((n) => n + 1);
    setBusy(true);
    setMsg("");
    setProgress(0);
    try {
      const fd = new FormData();
      fd.set("first_name", info.first_name);
      fd.set("last_name", info.last_name);
      fd.set("phone", info.phone);
      fd.set("copies", String(copies));
      fd.set("consent", "on");
      fd.set("website", honeypot.current?.value || "");
      fd.set("photo", crop!.blob, "photo.jpg");
      fd.set("face_detected", crop!.face ? "1" : "0");
      if (online) {
        fd.set("wave_txn", txn);
        fd.set("receipt", await shrinkImage(receipt!), "recu.jpg");
      }
      const { status, data } = await upload(fd, setProgress);
      if (status < 200 || status >= 300) {
        const fields = (data.fields as Errors) || {};
        setErrors(fields);
        setMsg((data.error as string) || "Une erreur est survenue.");
        const first = Object.keys(fields).map((k) => (FIELD_STEP[k] ? stepOf(FIELD_STEP[k]) : -1)).filter((x) => x >= 0).sort((a, b) => a - b)[0];
        if (first !== undefined && first < last) goTo(first);
        return;
      }
      setDone(data.ref as string);
      scrollTop();
    } catch {
      setMsg("Connexion impossible. Vérifie ton réseau et réessaie.");
    } finally {
      setBusy(false);
    }
  }

  const copy = (k: string, v: string) => {
    navigator.clipboard?.writeText(v);
    setCopied(k);
    setTimeout(() => setCopied(""), 1500);
  };

  if (done) return <Success online={online} code={done} onCopy={() => copy("ref", done)} copied={copied === "ref"} />;

  const err = (k: string) => (errors[k] ? <p className="err animate-fade">{errors[k]}</p> : null);
  const inv = (k: string) => (errors[k] ? true : undefined);

  return (
    <div ref={rootRef} className="panel scroll-mt-4 overflow-hidden">
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      {/* ---------- Progression ---------- */}
      <div className="border-b border-line bg-gradient-to-b from-paper/60 to-white px-5 pb-5 pt-6 sm:px-8">
        <div className="flex items-center justify-between text-xs font-semibold text-muted">
          <span>Étape {step + 1} sur {steps.length}</span>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 font-bold text-brand">{online ? fcfa(price) : "Déjà payé"}</span>
        </div>
        <ol className={`relative mt-4 grid ${online ? "grid-cols-4" : "grid-cols-3"}`}>
          <div className="absolute top-5 h-1 rounded-full bg-line" style={{ left: `${50 / steps.length}%`, right: `${50 / steps.length}%` }} />
          <div
            className="absolute top-5 h-1 rounded-full bg-gradient-to-r from-brand to-mint transition-all duration-500 ease-out"
            style={{ left: `${50 / steps.length}%`, width: `${(step / steps.length) * 100}%` }}
          />
          {steps.map(({ t, I }, i) => {
            const state = i < step ? "done" : i === step ? "now" : "todo";
            return (
              <li key={t} className="relative flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={i >= step}
                  onClick={() => goTo(i)}
                  className={`grid h-11 w-11 place-items-center rounded-2xl transition-all duration-300 ${
                    state === "done"
                      ? "bg-brand text-white shadow-md shadow-brand/30 hover:scale-105"
                      : state === "now"
                        ? "scale-110 bg-ink text-white shadow-xl shadow-ink/25"
                        : "bg-white text-muted ring-1 ring-line"
                  }`}
                  aria-label={t}
                >
                  {state === "done" ? <ICheck className="h-5 w-5" /> : <I className="h-5 w-5" />}
                </button>
                <span className={`text-[11px] font-semibold sm:text-xs ${state === "todo" ? "text-muted" : "text-ink"}`}>{t}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* ---------- Contenu ---------- */}
      <div key={step} className={`min-h-[320px] px-5 py-7 sm:px-8 ${dir === "f" ? "animate-step" : "animate-step-back"}`}>
        {cur === "info" ? (
          <div>
            {offers.length > 1 ? (
            <>
            <StepTitle title={online ? "Choisis ta formule" : "Quelle formule as-tu payée ?"} sub="Photos d'identité 3,5 × 4,5 cm, prêtes à découper." />
            <div role="radiogroup" className="mb-7 grid grid-cols-2 gap-3">
              {offers.map((o) => {
                const on = o.copies === copies;
                return (
                  <button key={o.copies} type="button" role="radio" aria-checked={on} onClick={() => setCopies(o.copies)}
                    className={`relative overflow-hidden rounded-2xl p-4 text-left transition duration-300 sm:p-5 ${on ? "scale-[1.02] bg-ink text-white shadow-xl shadow-ink/20" : "bg-paper/70 ring-1 ring-line hover:ring-brand"}`}>
                    <span className={`absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full transition ${on ? "bg-sun text-ink" : "bg-white ring-1 ring-line"}`}>
                      {on ? <ICheck className="h-4 w-4" /> : null}
                    </span>
                    <div className="flex gap-1">
                      {Array.from({ length: Math.min(o.copies, 6) }).map((_, i) => (
                        <span key={i} className={`h-7 w-[22px] rounded-[5px] transition ${on ? "bg-gradient-to-b from-[#dbeee8] to-[#9fd0c2]" : "bg-gradient-to-b from-white to-[#e7e5de] ring-1 ring-line"}`} style={{ transitionDelay: `${i * 40}ms` }} />
                      ))}
                    </div>
                    <div className={`mt-3 text-sm font-semibold ${on ? "text-white/70" : "text-muted"}`}>{o.copies} photo{o.copies > 1 ? "s" : ""}</div>
                    <div className="whitespace-nowrap text-xl font-black tracking-tight sm:text-2xl">{fcfa(o.price)}</div>
                  </button>
                );
              })}
            </div>
            <h3 className="mb-4 text-lg font-extrabold">Tes informations</h3>
            </>
            ) : (
            <>
            <div className="mb-7 flex items-center gap-4 rounded-2xl bg-ink p-4 text-white shadow-xl shadow-ink/20 sm:p-5">
              <div className="flex gap-1">
                {Array.from({ length: Math.min(copies, 6) }).map((_, i) => (
                  <span key={i} className="h-9 w-7 rounded-md bg-gradient-to-b from-[#dbeee8] to-[#9fd0c2]" />
                ))}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white/70">{copies} photos d&apos;identité 3,5 × 4,5 cm</div>
                <div className="whitespace-nowrap text-2xl font-black tracking-tight">{online ? fcfa(price) : "Déjà payé ✓"}</div>
              </div>
            </div>
            <StepTitle title="Faisons connaissance" sub="Ton nom sera écrit sous tes photos pour la distribution." />
            </>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="first_name">Prénom</label>
                <input id="first_name" className="field" autoComplete="given-name" maxLength={60} value={info.first_name}
                  onChange={(e) => setInfo({ ...info, first_name: e.target.value })} aria-invalid={inv("first_name")} placeholder="Awa" />
                {err("first_name")}
              </div>
              <div>
                <label className="label" htmlFor="last_name">Nom</label>
                <input id="last_name" className="field" autoComplete="family-name" maxLength={60} value={info.last_name}
                  onChange={(e) => setInfo({ ...info, last_name: e.target.value })} aria-invalid={inv("last_name")} placeholder="Diop" />
                {err("last_name")}
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="phone">Téléphone</label>
                <input id="phone" type="tel" inputMode="tel" className="field" placeholder="77 123 45 67" autoComplete="tel" maxLength={20}
                  value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} aria-invalid={inv("phone")}
                  onKeyDown={(e) => e.key === "Enter" && next()} />
                {err("phone")}
                <p className="mt-1.5 text-xs text-muted">Il te servira à suivre ta demande.</p>
              </div>
            </div>
          </div>
        ) : null}

        {cur === "photo" ? (
          <div>
            <StepTitle title="Ta plus belle photo" sub="On détecte ton visage et on cadre automatiquement au format 3,5 × 4,5 cm." />
            {photoFile ? (
              <PhotoCropper file={photoFile} onChange={setCrop} />
            ) : (
              <label className={`group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition hover:border-brand hover:bg-brand-50/50 ${errors.photo ? "border-danger bg-[#fff8f6]" : "border-line bg-paper/60"}`}>
                <span className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand to-mint text-white shadow-lg shadow-brand/30 transition group-hover:scale-110">
                  <ICamera className="h-8 w-8" />
                  <span className="animate-ring absolute inset-0 rounded-2xl" />
                </span>
                <span className="text-base font-bold">Prendre ou choisir une photo</span>
                <span className="text-sm text-muted">Selfie ou photo de ta galerie</span>
                <PhotoInput onFile={(f) => { setPhotoFile(f); setErrors({}); }} />
              </label>
            )}
            {photoFile ? (
              <label className="btn btn-ghost mt-5 cursor-pointer text-sm">
                <IImage className="h-4 w-4" /> Changer de photo
                <PhotoInput onFile={(f) => { setPhotoFile(f); setErrors({}); }} />
              </label>
            ) : null}
            {err("photo")}
            <ul className="mt-5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {[["🧱", "Mur clair derrière toi"], ["🙂", "Visage de face"], ["💡", "Bonne lumière"], ["🕶️", "Sans lunettes de soleil"]].map(([e, t]) => (
                <li key={t} className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2.5 font-medium text-muted">
                  <span className="text-base">{e}</span>{t}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {cur === "pay" ? (
          <div>
            <StepTitle title="Paiement Wave" sub="Paie, puis reviens ici avec la capture du reçu." />
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1dc8ff] via-[#12b3f0] to-[#0b8fd1] p-5 text-[#04263a] shadow-xl shadow-[#1dc8ff]/25 sm:p-6">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
              <div className="relative flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider opacity-70">Montant à payer</div>
                  <div className="mt-1 text-4xl font-black tracking-tight">{fcfa(price)}</div>
                </div>
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/90 text-xl font-black text-[#0b8fd1] shadow">W</div>
              </div>
              {settings.waveLink ? (
                <a href={settings.waveLink} target="_blank" rel="noopener noreferrer"
                  className="btn relative mt-5 w-full bg-white py-4 text-base text-[#04263a] shadow-lg hover:bg-white">
                  <span className="animate-ring absolute inset-0 rounded-2xl" />
                  Payer avec Wave <IExternal className="h-4 w-4" />
                </a>
              ) : null}
              {settings.waveNumber ? (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-white/25 p-3 backdrop-blur">
                  <div>
                    <div className="text-xs font-semibold opacity-75">{settings.waveLink ? "Ou envoie au numéro" : "Numéro Wave"}{settings.waveName ? ` · ${settings.waveName}` : ""}</div>
                    <div className="font-mono text-lg font-bold tracking-wide">{settings.waveNumber}</div>
                  </div>
                  <button type="button" onClick={() => copy("num", settings.waveNumber.replace(/\s/g, ""))} className="btn bg-white/80 px-3 py-2 text-sm text-[#04263a]">
                    {copied === "num" ? <><ICheck className="h-4 w-4" /> Copié</> : <><ICopy className="h-4 w-4" /> Copier</>}
                  </button>
                </div>
              ) : null}
              <ol className="relative mt-4 space-y-1.5 text-sm font-medium">
                {[
                  settings.waveLink ? `Appuie sur « Payer avec Wave »${settings.waveName ? ` (${settings.waveName})` : ""}` : "Ouvre Wave et envoie au numéro ci-dessus",
                  `Entre exactement ${fcfa(price)} et confirme`,
                  "Fais une capture d'écran du reçu",
                ].map((t, i) => (
                  <li key={t} className="flex items-center gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#04263a] text-[11px] font-bold text-white">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <span className="label">Capture du reçu</span>
                <label className={`group flex h-[116px] cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed p-3 transition hover:border-brand ${errors.receipt ? "border-danger bg-[#fff8f6]" : receipt ? "border-brand bg-brand-50/50" : "border-line bg-paper/60"}`}>
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) { setReceipt(f); setErrors((x) => ({ ...x, receipt: "" })); }
                    e.target.value = "";
                  }} />
                  {receiptUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={receiptUrl} alt="Capture du reçu" className="animate-pop h-[88px] w-16 rounded-xl object-cover shadow ring-1 ring-black/5" />
                  ) : (
                    <span className="grid h-[88px] w-16 place-items-center rounded-xl bg-white text-muted ring-1 ring-line transition group-hover:text-brand"><IImage className="h-6 w-6" /></span>
                  )}
                  <span className="text-sm">
                    <b className="block">{receipt ? "Capture ajoutée ✓" : "Ajouter la capture"}</b>
                    <span className="text-muted">{receipt ? "Touche pour changer" : "Depuis ta galerie"}</span>
                  </span>
                </label>
                {err("receipt")}
              </div>
              <div>
                <label className="label" htmlFor="wave_txn">Identifiant de transaction</label>
                <input id="wave_txn" className="field font-mono uppercase tracking-wide" placeholder="T_ABC123…" maxLength={60} autoCapitalize="characters"
                  value={txn} onChange={(e) => setTxn(e.target.value)} aria-invalid={inv("wave_txn")} />
                {err("wave_txn")}
                <p className="mt-1.5 text-xs text-muted">Dans Wave, ouvre le paiement : l&apos;identifiant est écrit en bas du reçu.</p>
              </div>
            </div>
          </div>
        ) : null}

        {cur === "send" ? (
          <div>
            <StepTitle title="Tout est prêt ?" sub="Vérifie une dernière fois, puis envoie." />
            <div className="grid gap-4 sm:grid-cols-[150px_1fr]">
              <div className="relative mx-auto w-[150px] self-start">
                {cropUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cropUrl} alt="Ta photo" className="aspect-[35/45] w-full rounded-2xl object-cover shadow-xl ring-4 ring-white" />
                ) : null}
                <button type="button" onClick={() => goTo(stepOf("photo"))} className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand shadow-md">Modifier</button>
              </div>
              <dl className="divide-y divide-line rounded-2xl bg-paper/70 px-4 text-sm">
                <Row k="Formule" v={`${copies} photo${copies > 1 ? "s" : ""}`} onEdit={() => goTo(0)} />
                <Row k="Nom" v={`${info.first_name} ${info.last_name.toUpperCase()}`} onEdit={() => goTo(0)} />
                <Row k="Téléphone" v={info.phone} onEdit={() => goTo(0)} />
                {online ? (<>
                <Row k="Transaction" v={<span className="font-mono">{txn}</span>} onEdit={() => goTo(stepOf("pay"))} />
                <Row k="Reçu" v={receiptUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={receiptUrl} alt="" className="h-10 w-8 rounded-md object-cover ring-1 ring-line" />
                ) : "—"} onEdit={() => goTo(stepOf("pay"))} />
                </>) : null}
                <div className="flex items-center justify-between py-3">
                  <dt className="font-bold">{online ? "Total" : "Paiement"}</dt>
                  <dd className="text-lg font-black text-brand">{online ? fcfa(price) : "Déjà payé"}</dd>
                </div>
              </dl>
            </div>
            <label className={`mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition ${errors.consent ? "border-danger bg-[#fff8f6]" : consent ? "border-brand bg-brand-50/50" : "border-line"}`}>
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition ${consent ? "border-brand bg-brand text-white" : "border-[#c9c5b9] bg-white"}`}>
                {consent ? <ICheck className="h-3.5 w-3.5" /> : null}
              </span>
              <input type="checkbox" className="sr-only" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrors({}); }} />
              <span>J&apos;accepte que ma photo soit utilisée uniquement pour imprimer mes photos d&apos;identité.</span>
            </label>
            {err("consent")}
          </div>
        ) : null}

        {msg ? (
          <div role="alert" className="animate-fade mt-5 rounded-2xl bg-[#fbe9e5] p-4 text-sm font-medium text-danger">{msg}</div>
        ) : null}
      </div>

      {/* ---------- Navigation ---------- */}
      <div className="sticky bottom-0 flex items-center gap-3 border-t border-line bg-white/90 px-5 py-4 backdrop-blur sm:px-8">
        {step > 0 ? (
          <button type="button" className="btn btn-ghost px-4" onClick={() => goTo(step - 1)} disabled={busy} aria-label="Retour">
            <IArrowLeft className="h-5 w-5" />
          </button>
        ) : null}
        {step < last ? (
          <button key={`n${shake}`} type="button" onClick={next} className={`btn btn-primary group flex-1 py-4 text-base ${shake ? "animate-[shake_.4s]" : ""}`}>
            Continuer <IArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
          </button>
        ) : (
          <button key={`s${shake}`} type="button" onClick={submit} disabled={busy} className={`btn btn-primary relative flex-1 overflow-hidden py-4 text-base ${shake ? "animate-[shake_.4s]" : ""}`}>
            {busy ? (
              <>
                <span className="absolute inset-y-0 left-0 bg-white/20 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
                <span className="spinner" />
                <span className="relative">{progress < 1 ? `Envoi… ${Math.round(progress * 100)} %` : "Finalisation…"}</span>
              </>
            ) : (
              <>Envoyer{online ? ` · ${fcfa(price)}` : " ma photo"}</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function PhotoInput({ onFile }: { onFile: (f: File) => void }) {
  return (
    <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
      const f = e.target.files?.[0];
      if (f) onFile(f);
      e.target.value = "";
    }} />
  );
}

function StepTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted">{sub}</p>
    </div>
  );
}

function Row({ k, v, onEdit }: { k: string; v: React.ReactNode; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <dt className="text-muted">{k}</dt>
      <dd className="flex min-w-0 items-center gap-3 text-right font-semibold">
        <span className="truncate">{v}</span>
        <button type="button" onClick={onEdit} className="text-xs font-bold text-brand hover:underline">Modifier</button>
      </dd>
    </div>
  );
}

function Success({ online, code, onCopy, copied }: { online: boolean; code: string; onCopy: () => void; copied: boolean }) {
  const confetti = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${(i % 9) * 0.08}s`,
        color: ["#f2a93b", "#22a58b", "#1dc8ff", "#0e6b5c", "#ffd58a"][i % 5],
        rot: (i * 47) % 360,
      })),
    [],
  );
  return (
    <div className="panel relative overflow-hidden">
      <div className="relative overflow-hidden bg-night px-6 pb-10 pt-12 text-center text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {confetti.map((c, i) => (
            <span key={i} className="confetti" style={{ left: c.left, animationDelay: c.delay, background: c.color, transform: `rotate(${c.rot}deg)` }} />
          ))}
        </div>
        <svg viewBox="0 0 52 52" className="relative mx-auto h-20 w-20" aria-hidden="true">
          <circle className="check-circle" cx="26" cy="26" r="24" fill="none" stroke="#22a58b" strokeWidth="3" />
          <path className="check-mark" d="M15 27l7 7 15-15" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h2 className="animate-rise relative mt-5 text-3xl font-extrabold" style={{ animationDelay: ".5s" }}>Demande envoyée !</h2>
        <p className="animate-rise relative mt-2 text-white/65" style={{ animationDelay: ".6s" }}>{online ? "On vérifie ton paiement" : "On vérifie ta demande"}, puis on imprime ta photo.</p>
      </div>
      <div className="p-6 text-center sm:p-8">
        <p className="text-sm font-semibold text-muted">Ton code de suivi</p>
        <button type="button" onClick={onCopy} className="group mx-auto mt-2 flex items-center gap-3 rounded-2xl border-2 border-dashed border-brand/40 bg-brand-50/60 px-5 py-3 transition hover:border-brand">
          <span className="select-all font-mono text-3xl font-black tracking-[.15em] text-ink">{code}</span>
          <span className="text-brand">{copied ? <ICheck className="h-5 w-5" /> : <ICopy className="h-5 w-5" />}</span>
        </button>
        <p className="mt-3 text-sm text-muted">Fais une capture de cet écran pour garder ton code.</p>

        <ol className="mx-auto mt-8 grid max-w-md grid-cols-3 gap-2 text-xs font-semibold">
          {[["Envoyée", true], ["Vérifiée", false], ["Imprimée", false]].map(([t, on], i) => (
            <li key={t as string} className="flex flex-col items-center gap-2">
              <span className={`grid h-8 w-8 place-items-center rounded-full ${on ? "bg-brand text-white" : "bg-paper text-muted"}`}>{on ? <ICheck className="h-4 w-4" /> : i + 1}</span>
              <span className={on ? "text-ink" : "text-muted"}>{t as string}</span>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <a href="/suivi" className="btn btn-primary">Suivre ma demande</a>
          <button type="button" className="btn btn-ghost" onClick={() => location.reload()}>Nouvelle demande</button>
        </div>
      </div>
    </div>
  );
}
