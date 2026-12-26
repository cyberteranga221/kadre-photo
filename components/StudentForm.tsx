"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { CropResult } from "./PhotoCropper";
import { ICamera, ICheck, ICopy, IExternal, IImage } from "./Icons";

const PhotoCropper = dynamic(() => import("./PhotoCropper"), {
  ssr: false,
  loading: () => <div className="skeleton aspect-[35/45] w-full max-w-[240px] rounded" />,
});

type Props = {
  school: { slug: string; name: string; /** 0 si l'école encaisse */ price: number; online: boolean };
  wave: { number: string; name: string; link: string } | null;
  /** Photo urgente : commande directe, avec livraison ou retrait. */
  express?: { price: number; pickup: string; zones: { name: string; fee: number }[] };
};
type Errors = Record<string, string>;

const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
const NAME_RE = /^[\p{L}][\p{L} '’.-]*$/u;
// Ordre des champs à l'écran : on amène l'élève au premier qui pose problème.
const ORDER = ["first_name", "last_name", "phone", "photo", "zone", "address", "receipt", "wave_txn", "consent"];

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

/** Envoi avec progression (XHR, pour suivre l'upload). */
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

export default function StudentForm({ school, wave, express }: Props) {
  const [info, setInfo] = useState({ first_name: "", last_name: "", phone: "" });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [crop, setCrop] = useState<CropResult | null>(null);
  // Quartier livré, "" pour un retrait, null tant que rien n'est choisi.
  const [zone, setZone] = useState<string | null>(express && !express.zones.length ? "" : null);
  const [address, setAddress] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [txn, setTxn] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const honeypot = useRef<HTMLInputElement>(null);
  const receiptUrl = useObjectUrl(receipt);
  const price = school.price + (express?.zones.find((z) => z.name === zone)?.fee ?? 0);

  useEffect(() => {
    import("./PhotoCropper").then((m) => m.preloadDetector());
  }, []);

  function validate(): Errors {
    const e: Errors = {};
    for (const k of ["first_name", "last_name"] as const) {
      const v = info[k].trim();
      if (!v) e[k] = k === "first_name" ? "Entrez votre prénom" : "Entrez votre nom";
      else if (!NAME_RE.test(v)) e[k] = "Lettres uniquement";
    }
    const p = info.phone.replace(/[\s.()-]/g, "");
    if (!p) e.phone = "Entrez votre numéro de téléphone";
    else if (!/^\+?\d{9,15}$/.test(p)) e.phone = "Ce numéro n'est pas complet";
    if (!crop) e.photo = photoFile ? "La photo se prépare, patientez un instant" : "Ajoutez votre photo";
    if (express) {
      if (zone === null) e.zone = "Choisissez comment recevoir vos photos";
      else if (zone && address.trim().length < 3) e.address = "Entrez votre adresse";
    }
    if (school.online) {
      if (!receipt) e.receipt = "Ajoutez la capture du reçu";
      if (txn.trim().length < 4) e.wave_txn = "Entrez l'identifiant de transaction";
    }
    if (!consent) e.consent = "Cochez la case pour envoyer votre photo";
    return e;
  }

  function show(e: Errors) {
    setErrors(e);
    const first = ORDER.find((k) => e[k]);
    if (!first) return;
    const el = document.getElementById(first);
    el?.focus({ preventScroll: true });
    (el?.closest("[data-field]") ?? el)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    const e = validate();
    show(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setMsg("");
    setProgress(0);
    try {
      const fd = new FormData();
      if (express) {
        fd.set("kind", "express");
        fd.set("zone", zone || "");
        fd.set("address", address);
      } else fd.set("school", school.slug);
      fd.set("first_name", info.first_name);
      fd.set("last_name", info.last_name);
      fd.set("phone", info.phone);
      fd.set("consent", "on");
      fd.set("website", honeypot.current?.value || "");
      fd.set("photo", crop!.blob, "photo.jpg");
      fd.set("face_detected", crop!.face ? "1" : "0");
      if (school.online) {
        fd.set("wave_txn", txn);
        fd.set("receipt", await shrinkImage(receipt!), "recu.jpg");
      }
      const { status, data } = await upload(fd, setProgress);
      if (status < 200 || status >= 300) {
        show((data.fields as Errors) || {});
        setMsg((data.error as string) || "Une erreur est survenue. Réessayez.");
        return;
      }
      setDone(data.ref as string);
      window.scrollTo({ top: 0 });
    } catch {
      setMsg("L'envoi n'a pas abouti. Vérifiez votre connexion internet et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const copy = (v: string) => {
    navigator.clipboard?.writeText(v);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (done) return <Success school={school} pickup={express ? (zone ? "" : express.pickup) : undefined} code={done} onCopy={() => copy(done)} copied={copied} />;

  const err = (k: string) => (errors[k] ? <p id={`${k}-err`} className="err">{errors[k]}</p> : null);
  const inv = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });
  const text = (k: "first_name" | "last_name" | "phone") => ({
    id: k,
    className: "field",
    value: info[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setInfo({ ...info, [k]: e.target.value }); clear(k); },
    ...inv(k),
  });
  const pick = (f: File) => { setPhotoFile(f); clear("photo"); };

  return (
    <form onSubmit={submit} noValidate className="space-y-10">
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <Part title="Vos informations">
        <div className="grid gap-5 sm:grid-cols-2">
          <div data-field>
            <label className="label" htmlFor="first_name">Prénom</label>
            <input {...text("first_name")} autoComplete="given-name" maxLength={60} />
            {err("first_name")}
          </div>
          <div data-field>
            <label className="label" htmlFor="last_name">Nom</label>
            <input {...text("last_name")} autoComplete="family-name" maxLength={60} />
            {err("last_name")}
          </div>
          <div data-field className="sm:col-span-2">
            <label className="label" htmlFor="phone">Téléphone</label>
            <input {...text("phone")} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="77 123 45 67" />
            {err("phone")}
          </div>
        </div>
      </Part>

      <Part title="Votre photo">
        <div data-field>
          {photoFile ? (
            <>
              <PhotoCropper file={photoFile} onChange={(r) => { setCrop(r); if (r) clear("photo"); }} />
              <label className="btn btn-ghost btn-sm mt-4 focus-within:ring-3 focus-within:ring-brand/40">
                <IImage className="h-4 w-4" /> Changer de photo
                <FileInput id="photo" onFile={pick} />
              </label>
            </>
          ) : (
            <label className={`flex items-center gap-5 rounded-lg border-2 border-dashed p-4 transition-colors hover:border-brand hover:bg-brand-50 focus-within:border-brand sm:p-5 ${errors.photo ? "border-danger bg-danger-50" : "border-[#aab1c2] bg-paper"}`}>
              <span className="grid aspect-[35/45] w-24 shrink-0 place-items-center rounded bg-brand text-white"><ICamera className="h-9 w-9" /></span>
              <span>
                <b className="block text-lg">Prendre ou choisir une photo</b>
                <span className="mt-1 block text-muted">Le cadrage au format 3,5 × 4,5 cm se fait ensuite.</span>
              </span>
              <FileInput id="photo" onFile={pick} />
            </label>
          )}
          {err("photo")}
          <ul className="mt-5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {["Mur clair et uni derrière vous", "Visage de face, bien droit", "Lumière devant vous, sans ombre", "Sans lunettes de soleil ni casquette"].map((t) => (
              <li key={t} className="flex items-start gap-2"><ICheck className="mt-0.5 h-5 w-5 shrink-0 text-ok" />{t}</li>
            ))}
          </ul>
        </div>
      </Part>

      {express ? (
        <Part title="Livraison">
          <div data-field>
            <div id="zone" tabIndex={-1} role="radiogroup" aria-label="Comment recevoir vos photos" className="divide-y divide-line rounded-lg border border-line outline-none" {...inv("zone")}>
              {[...express.zones.map((z) => ({ v: z.name, t: z.name, d: "Livraison", p: z.fee })), ...(express.pickup ? [{ v: "", t: "Je viens les retirer", d: express.pickup, p: 0 }] : [])].map((o) => (
                <label key={o.v} className={`flex cursor-pointer items-center gap-3 p-4 first:rounded-t-lg last:rounded-b-lg ${zone === o.v ? "bg-brand-50" : "hover:bg-paper"}`}>
                  <input type="radio" name="zone" className="h-5 w-5 shrink-0 accent-brand" checked={zone === o.v} onChange={() => { setZone(o.v); clear("zone"); clear("address"); }} />
                  <span className="min-w-0 flex-1"><b className="block">{o.t}</b><span className="text-sm text-muted">{o.d}</span></span>
                  <b className="shrink-0 whitespace-nowrap tabular-nums">{fcfa(express.price + o.p)}</b>
                </label>
              ))}
            </div>
            {err("zone")}
          </div>
          {zone ? (
            <div data-field className="mt-5">
              <label className="label" htmlFor="address">Adresse de livraison</label>
              <input id="address" className="field" autoComplete="street-address" maxLength={200} placeholder="Rue, immeuble, repère proche" value={address}
                onChange={(e) => { setAddress(e.target.value); clear("address"); }} {...inv("address")} />
              {err("address")}
            </div>
          ) : null}
        </Part>
      ) : null}

      {school.online && wave ? (
        <Part title="Votre paiement Wave">
          <div className="rounded-lg border border-line bg-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm text-muted">Montant à payer</div>
                {express && zone === null ? (
                  <div className="font-bold">Choisissez d&apos;abord la livraison</div>
                ) : <div data-total className="text-3xl font-extrabold tracking-tight">{fcfa(price)}</div>}
              </div>
              {wave.link ? (
                <a href={wave.link} target="_blank" rel="noopener noreferrer" className="btn bg-wave text-[#04263a] hover:brightness-95">
                  Payer avec Wave <IExternal className="h-4 w-4" />
                </a>
              ) : null}
            </div>
            {wave.number ? (
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
                <div>
                  <div className="text-sm text-muted">{wave.link ? "Ou envoyez au numéro" : "Numéro Wave"}{wave.name ? `, ${wave.name}` : ""}</div>
                  <div className="text-lg font-bold tabular-nums">{wave.number}</div>
                </div>
                <button type="button" onClick={() => copy(wave.number.replace(/\s/g, ""))} className="btn btn-ghost btn-sm">
                  {copied ? <><ICheck className="h-4 w-4" /> Copié</> : <><ICopy className="h-4 w-4" /> Copier</>}
                </button>
              </div>
            ) : wave.name ? <p className="mt-3 text-sm text-muted">Compte : {wave.name}</p> : null}
          </div>
          <p className="mt-4">Une fois le paiement fait, faites une capture du reçu et ajoutez-la ici.</p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div data-field>
              <span className="label">Capture du reçu</span>
              <label className={`flex min-h-24 items-center gap-4 rounded-lg border-2 border-dashed p-3 transition-colors hover:border-brand focus-within:border-brand ${errors.receipt ? "border-danger bg-danger-50" : "border-[#aab1c2]"}`}>
                <FileInput id="receipt" onFile={(f) => { setReceipt(f); clear("receipt"); }} />
                {receiptUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={receiptUrl} alt="Capture du reçu" className="h-20 w-14 rounded object-cover" />
                ) : (
                  <span className="grid h-20 w-14 place-items-center rounded bg-paper text-muted"><IImage className="h-6 w-6" /></span>
                )}
                <b>{receipt ? "Changer la capture" : "Ajouter la capture"}</b>
              </label>
              {err("receipt")}
            </div>
            <div data-field>
              <label className="label" htmlFor="wave_txn">Identifiant de transaction</label>
              <input id="wave_txn" className="field uppercase" placeholder="T_ABC123" maxLength={60} autoCapitalize="characters" autoComplete="off"
                value={txn} onChange={(e) => { setTxn(e.target.value); clear("wave_txn"); }} {...inv("wave_txn")} />
              {err("wave_txn")}
              <p className="mt-2 text-sm text-muted">Il est écrit en bas du reçu, dans Wave.</p>
            </div>
          </div>
        </Part>
      ) : null}

      <div className="border-t border-line pt-6">
        <div data-field>
          <label className="flex cursor-pointer items-start gap-3">
            <input id="consent" type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-brand" checked={consent}
              onChange={(e) => { setConsent(e.target.checked); clear("consent"); }} {...inv("consent")} />
            <span>J&apos;accepte que ma photo soit utilisée uniquement pour imprimer{express ? " et me remettre" : ""} mes photos d&apos;identité.</span>
          </label>
          {err("consent")}
        </div>
        {msg ? <p role="alert" className="mt-5 rounded-lg bg-danger-50 p-4 font-semibold text-danger">{msg}</p> : null}
        <button disabled={busy} className="btn btn-primary mt-6 min-h-14 w-full text-lg">
          {busy ? <><span className="spinner" /> {progress < 1 ? `Envoi en cours, ${Math.round(progress * 100)} %` : "Enregistrement"}</> : "Envoyer ma photo"}
        </button>
      </div>
    </form>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-5 text-xl font-extrabold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function FileInput({ id, onFile }: { id: string; onFile: (f: File) => void }) {
  return (
    <input id={id} type="file" accept="image/*" className="sr-only" onChange={(e) => {
      const f = e.target.files?.[0];
      if (f) onFile(f);
      e.target.value = "";
    }} />
  );
}

function Success({ school, pickup, code, onCopy, copied }: { school: Props["school"]; /** photo urgente : adresse de retrait, vide si livraison */ pickup?: string; code: string; onCopy: () => void; copied: boolean }) {
  return (
    <div className="animate-fade" role="status">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-ok text-white"><ICheck className="h-7 w-7" /></span>
      <h2 className="mt-5 text-3xl font-extrabold tracking-tight">Demande envoyée</h2>
      <p className="mt-2 text-lg text-muted">
        Votre photo va être contrôlée puis imprimée.{" "}
        {pickup === undefined ? `Vous récupérerez vos tirages auprès de votre école, ${school.name}.`
          : pickup ? `Nous vous appelons dès qu'elle est prête. Retrait : ${pickup}.` : "Gardez votre téléphone allumé, nous vous appelons pour la livraison."}
      </p>
      <div className="mt-8 rounded-lg border border-line bg-paper p-5">
        <div className="text-sm font-semibold text-muted">Votre code de suivi</div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <span data-ref className="select-all whitespace-nowrap text-3xl font-extrabold tracking-wide tabular-nums">{code}</span>
          <button type="button" onClick={onCopy} className="btn btn-ghost btn-sm">
            {copied ? <><ICheck className="h-4 w-4" /> Copié</> : <><ICopy className="h-4 w-4" /> Copier</>}
          </button>
        </div>
        <p className="mt-3 text-sm text-muted">Faites une capture de cet écran pour garder votre code.</p>
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <a href={`/suivi?code=${code}`} className="btn btn-primary">Suivre ma demande</a>
        <button type="button" className="btn btn-ghost" onClick={() => location.reload()}>Envoyer une autre photo</button>
      </div>
    </div>
  );
}
