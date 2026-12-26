"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { CropResult } from "./PhotoCropper";
import { IArrowLeft, IArrowRight, ICamera, ICheck, ICopy, IExternal, IImage } from "./Icons";
import Camera from "./Camera";

const PhotoCropper = dynamic(() => import("./PhotoCropper"), {
  ssr: false,
  loading: () => <div className="skeleton aspect-[35/45] w-full max-w-[240px] rounded" />,
});

type Props = {
  school: { slug: string; name: string; copies: number; /** 0 si l'école encaisse */ price: number; online: boolean };
  wave: { number: string; name: string; link: string } | null;
  /** Photo urgente : commande directe, avec livraison ou retrait. */
  express?: { price: number; pickup: string; zones: { name: string; fee: number }[] };
};
type Errors = Record<string, string>;

const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
const NAME_RE = /^[\p{L}][\p{L} '’.-]*$/u;
type Step = "photo" | "infos" | "paiement";
const TITLES: Record<Step, [string, string]> = { // titre court, question posée
  photo: ["Photo", "Votre photo"],
  infos: ["Vous", "Vos informations"],
  paiement: ["Paiement", "Votre paiement Wave"],
};
// Champs de chaque étape, dans l'ordre de l'écran : on amène la personne au premier qui pose problème.
const FIELDS: Record<Step, string[]> = {
  photo: ["photo"], infos: ["full_name", "first_name", "last_name", "phone", "zone", "address"], paiement: ["receipt", "wave_txn"],
};
const DRAFT = "sp-infos";
const ORDER = "sp-commande"; // commande enregistrée, retrouvée au retour de Wave
type Done = { ref: string; amount: number; /** adresse de retrait, vide si livraison */ pickup: string };

/** Lien Wave Business avec le montant déjà rempli. */
function payLink(link: string, amount: number) {
  try {
    const u = new URL(link);
    if (u.hostname === "pay.wave.com") u.searchParams.set("amount", String(amount));
    return u.href;
  } catch { return link; }
}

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
  // Commande directe : enregistrée d'abord, payée ensuite, sans reçu à joindre. Seules les écoles payées par Wave demandent le reçu.
  const proof = school.online && !express;
  const steps: Step[] = ["photo", "infos", ...(proof ? ["paiement" as const] : [])];
  const [at, setAt] = useState(0);
  const [back, setBack] = useState(false); // sens de l'animation
  const step = steps[at];
  const last = at === steps.length - 1;
  const top = useRef<HTMLDivElement>(null);
  const focus = useRef<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [noCam, setNoCam] = useState(false);
  const [info, setInfo] = useState({ full_name: "", first_name: "", last_name: "", phone: "" });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [crop, setCrop] = useState<CropResult | null>(null);
  // Quartier livré, "" pour un retrait, null tant que rien n'est choisi.
  const [zone, setZone] = useState<string | null>(!express ? null : !express.zones.length ? "" : express.zones.length === 1 && !express.pickup ? express.zones[0].name : null);
  const [address, setAddress] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [txn, setTxn] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const [copied, setCopied] = useState(false);
  const honeypot = useRef<HTMLInputElement>(null);
  const receiptUrl = useObjectUrl(receipt);
  const photoUrl = useObjectUrl(crop?.blob ?? null);
  const price = school.price + (express?.zones.find((z) => z.name === zone)?.fee ?? 0);

  useEffect(() => {
    // Photo choisie avant que la page soit prête (connexion lente) : on la récupère.
    const early = (document.getElementById("photo") as HTMLInputElement | null)?.files?.[0];
    if (early) setPhotoFile(early);
    import("./PhotoCropper").then((m) => m.preloadDetector());
    // Retour de Wave : si le téléphone a rechargé la page, on retrouve la commande.
    if (express) try { const o = JSON.parse(sessionStorage.getItem(ORDER) || "null"); if (o?.ref) setDone(o); } catch {}
    // Le téléphone peut recharger la page pendant le paiement dans Wave : on garde le texte déjà saisi.
    try { const d = JSON.parse(sessionStorage.getItem(DRAFT) || "null"); if (d) setInfo((i) => ({ ...i, ...d })); } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Le bouton retour du téléphone revient à l'étape précédente, sans quitter la page.
  useEffect(() => {
    const f = (e: PopStateEvent) => {
      const to = Number(e.state?.step ?? 0);
      setAt((x) => { setBack(to < x); return to; });
    };
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);

  // Nouvelle étape : on remonte en haut du formulaire, sauf si un champ à corriger va être affiché.
  useEffect(() => {
    const y = top.current?.getBoundingClientRect().top ?? 0;
    if (y < 80 && !focus.current) window.scrollBy({ top: y - 90, behavior: "smooth" });
  }, [at]);

  useEffect(() => {
    if (focus.current) {
      const el = document.getElementById(focus.current);
      focus.current = null;
      el?.focus({ preventScroll: true });
      (el?.closest("[data-field]") ?? el)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [at, errors]);

  function goTo(i: number) {
    setMsg("");
    if (i < at) return window.history.go(i - at);
    setBack(false);
    for (let k = at + 1; k <= i; k++) window.history.pushState({ step: k }, "");
    setAt(i);
  }

  function validate(): Errors {
    const e: Errors = {};
    if (express) {
      const v = info.full_name.trim();
      if (!v) e.full_name = "Entrez votre prénom et votre nom";
      else if (!NAME_RE.test(v)) e.full_name = "Lettres uniquement";
      else if (!/\s/.test(v)) e.full_name = "Ajoutez aussi votre nom";
    } else for (const k of ["first_name", "last_name"] as const) {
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
    if (proof) {
      if (!receipt) e.receipt = "Ajoutez la capture du reçu";
      if (txn.trim().length < 4) e.wave_txn = "Entrez l'identifiant de transaction";
    }
    return e;
  }

  /** Affiche les erreurs et ouvre la première étape concernée. */
  function show(e: Errors) {
    const i = steps.findIndex((x) => FIELDS[x].some((k) => e[k]));
    if (i >= 0) focus.current = FIELDS[steps[i]].find((k) => e[k])!;
    setErrors(e);
    if (i >= 0 && i !== at) goTo(i);
  }

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    const e = validate();
    if (!last) {
      const mine = Object.fromEntries(Object.entries(e).filter(([k]) => FIELDS[step].includes(k)));
      if (Object.keys(mine).length) return show(mine);
      setErrors({});
      if (step === "infos") try { sessionStorage.setItem(DRAFT, JSON.stringify(info)); } catch {}
      return goTo(at + 1);
    }
    if (Object.keys(e).length) return show(e);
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
      // « Prénom et nom » : le dernier mot est le nom de famille.
      const words = info.full_name.trim().split(/\s+/);
      fd.set("first_name", express ? words.slice(0, -1).join(" ") : info.first_name);
      fd.set("last_name", express ? words[words.length - 1] : info.last_name);
      fd.set("phone", info.phone);
      fd.set("consent", "on");
      fd.set("website", honeypot.current?.value || "");
      fd.set("photo", crop!.blob, "photo.jpg");
      fd.set("face_detected", crop!.face ? "1" : "0");
      if (proof) {
        fd.set("wave_txn", txn);
        fd.set("receipt", await shrinkImage(receipt!), "recu.jpg");
      }
      const { status, data } = await upload(fd, setProgress);
      if (status < 200 || status >= 300) {
        const f = { ...(data.fields as Errors) };
        if (express && (f.first_name || f.last_name)) f.full_name = f.first_name || f.last_name;
        show(f);
        setMsg((data.error as string) || "Une erreur est survenue. Réessayez.");
        return;
      }
      try { sessionStorage.removeItem(DRAFT); } catch {}
      const order = { ref: data.ref as string, amount: price, pickup: express && !zone ? express.pickup : "" };
      setDone(order);
      window.scrollTo({ top: 0 });
      if (express) {
        try { sessionStorage.setItem(ORDER, JSON.stringify(order)); } catch {}
        if (wave?.link) window.location.assign(payLink(wave.link, price));
      }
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

  if (done) return <Success school={school} done={done} wave={express ? wave : null} photo={photoUrl} onCopy={copy} copied={copied} />;

  const err = (k: string) => (errors[k] ? <p id={`${k}-err`} className="err">{errors[k]}</p> : null);
  const inv = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });
  const text = (k: "full_name" | "first_name" | "last_name" | "phone") => ({
    id: k,
    className: "field",
    value: info[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setInfo({ ...info, [k]: e.target.value }); clear(k); },
    ...inv(k),
  });
  const pick = (f: File) => { setPhotoFile(f); setCamera(false); clear("photo"); };
  // Sans caméra dans le navigateur (ou refusée), le téléphone ouvre son propre appareil photo.
  const native = () => { setCamera(false); document.getElementById("photo-native")?.click(); };
  const shoot = () => (!noCam && navigator.mediaDevices ? setCamera(true) : native());
  const pane = (x: Step) => ({ hidden: step !== x, className: step === x ? (back ? "step-prev" : at ? "step-next" : "") : undefined });
  const head = (x: Step) => <h2 className="mb-5 text-2xl font-extrabold tracking-tight">{TITLES[x][1]}</h2>;

  return (
    <>
      <div ref={top} className="mb-7">
        <div className="flex gap-1.5" role="progressbar" aria-label="Étapes" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={at + 1} aria-valuetext={`Étape ${at + 1} sur ${steps.length}, ${TITLES[step][0]}`}>
          {steps.map((x, i) => (
            <span key={x} className="flex-1">
              <span className="block h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full origin-left rounded-full bg-brand transition-transform duration-500 ease-out" style={{ transform: `scaleX(${i <= at ? 1 : 0})` }} /></span>
              <span className={`mt-2 block truncate text-center text-xs font-semibold transition-colors sm:text-sm ${i === at ? "text-brand" : i < at ? "text-ink" : "text-muted"}`}>{TITLES[x][0]}</span>
            </span>
          ))}
        </div>
      </div>

      <form onSubmit={submit} noValidate>
        <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        <section {...pane("photo")}>
          {head("photo")}
          <div data-field>
            {photoFile ? (
              <>
                <PhotoCropper file={photoFile} onChange={(r) => { setCrop(r); if (r) clear("photo"); }} />
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={shoot}><ICamera className="h-4 w-4" /> Reprendre</button>
                  <label className="btn btn-ghost btn-sm focus-within:ring-3 focus-within:ring-brand/40"><IImage className="h-4 w-4" /> Changer de photo<FileInput id="photo" onFile={pick} /></label>
                </div>
              </>
            ) : (
              <>
                <div className={`rounded-xl p-5 text-center transition-colors sm:p-7 ${errors.photo ? "bg-danger-50" : "bg-paper"}`}>
                  <div className="marked marked-lit mx-auto block w-32">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/photos/id-2.webp" alt="Exemple de bonne photo : de face, mur clair" width={280} height={360} className="w-full" /><i /><i /><i /><i />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-muted">Exemple de bonne photo</p>
                  <div className="mx-auto mt-5 grid max-w-md gap-3 sm:grid-cols-2">
                    <button type="button" onClick={shoot} className="btn btn-primary min-h-13"><ICamera /> Prendre une photo</button>
                    <label className="btn btn-ghost min-h-13 focus-within:ring-3 focus-within:ring-brand/40"><IImage /> Choisir une photo<FileInput id="photo" onFile={pick} /></label>
                  </div>
                </div>
                <ul className="mt-5 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {["Mur clair et uni derrière vous", "Visage de face, bien droit", "Lumière devant vous, sans ombre", "Sans lunettes de soleil ni casquette"].map((t) => (
                    <li key={t} className="flex items-start gap-2"><ICheck className="mt-0.5 h-5 w-5 shrink-0 text-ok" />{t}</li>
                  ))}
                </ul>
              </>
            )}
            {noCam && !photoFile ? <p role="status" className="mt-4 rounded-lg bg-warn-50 p-3 font-semibold text-warn">La caméra n&apos;est pas accessible ici. Appuyez encore sur « Prendre une photo », ou choisissez une photo déjà prise.</p> : null}
            {err("photo")}
          </div>
        </section>

        <section {...pane("infos")}>
          {head("infos")}
        <div className="grid gap-5 sm:grid-cols-2">
          {express ? (
          <div data-field className="sm:col-span-2">
            <label className="label" htmlFor="full_name">Prénom et nom</label>
            <input {...text("full_name")} autoComplete="name" maxLength={110} />
            {err("full_name")}
          </div>
          ) : (<>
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
          </>)}
          <div data-field className="sm:col-span-2">
            <label className="label" htmlFor="phone">Téléphone</label>
            <input {...text("phone")} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="77 123 45 67" />
            {err("phone")}
          </div>
        </div>
        {express ? (
          <div className="mt-5 space-y-5">
          {express.zones.length + (express.pickup ? 1 : 0) > 1 ? (
          <div data-field>
            <span className="label">Comment recevoir vos photos&nbsp;?</span>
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
          ) : null}
          {zone ? (
            <div data-field>
              <label className="label" htmlFor="address">Adresse de livraison</label>
              <input id="address" className="field" autoComplete="street-address" maxLength={200} placeholder="Quartier, rue, repère proche" value={address}
                onChange={(e) => { setAddress(e.target.value); clear("address"); }} {...inv("address")} />
              {err("address")}
              {express.zones.length === 1 && !express.pickup ? <p className="mt-3 rounded-lg bg-brand-50 p-3 font-semibold">{zone}</p> : null}
            </div>
          ) : null}
          </div>
        ) : null}
        </section>

        {proof && wave ? (
          <section {...pane("paiement")}>
            {head("paiement")}
          <div className="rounded-lg border border-line bg-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm text-muted">Montant à payer</div>
                <div data-total className="text-3xl font-extrabold tracking-tight">{fcfa(price)}</div>
              </div>
              {wave.link ? (
                <a href={payLink(wave.link, price)} target="_blank" rel="noopener noreferrer" className="btn bg-wave text-[#04263a] hover:brightness-95">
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
          </section>
        ) : null}

        {last ? <p className="mt-6 text-sm text-muted">En continuant, vous acceptez que votre photo serve uniquement à imprimer{express ? " et à vous remettre" : ""} vos photos d&apos;identité.</p> : null}
        {msg ? <p role="alert" className="mt-5 rounded-lg bg-danger-50 p-4 font-semibold text-danger">{msg}</p> : null}
        <div className="sticky bottom-0 z-10 -mx-5 mt-8 flex gap-3 border-t border-line bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:px-0 sm:pb-0">
          {at ? <button type="button" onClick={() => goTo(at - 1)} disabled={busy} className="btn btn-ghost min-h-13" aria-label="Étape précédente"><IArrowLeft /><span className="max-sm:sr-only">Retour</span></button> : null}
          <button disabled={busy} className={`btn relative min-h-13 flex-1 overflow-hidden px-3 text-lg ${last && express && wave?.link ? "bg-wave text-[#04263a] hover:brightness-95" : "btn-primary"}`}>
            {busy ? <span className="absolute inset-y-0 left-0 bg-white/20 transition-[width] duration-300" style={{ width: `${progress * 100}%` }} /> : null}
            <span className="relative inline-flex items-center gap-2">
              {busy ? <><span className="spinner" /> {progress < 1 ? `Envoi en cours, ${Math.round(progress * 100)} %` : "Enregistrement"}</> : last ? (!express ? "Envoyer ma photo" : !wave?.link ? "Commander" : zone === null ? "Payer avec Wave" : `Payer ${fcfa(price).replace("FCFA", "F")} avec Wave`) : <>Continuer <IArrowRight /></>}
            </span>
          </button>
        </div>
      </form>
      <input id="photo-native" type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
      {camera ? <Camera onShot={pick} onClose={() => setCamera(false)} onFail={() => { setNoCam(true); native(); }} /> : null}
    </>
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

/** `wave` est rempli pour une commande directe : il reste à la payer. */
function Success({ school, done, wave, photo, onCopy, copied }: { school: Props["school"]; done: Done; wave: Props["wave"]; photo: string; onCopy: (v: string) => void; copied: boolean }) {
  return (
    <div role="status" className="text-center">
      {/* Les tirages sortent d'une fente, avec la vraie photo de la personne. */}
      {photo ? (
      <div aria-hidden="true" className="mx-auto max-w-xs">
        <div className="relative z-10 h-3 rounded-full bg-ink" />
        <div className="-mt-1.5 overflow-hidden px-5 pb-4">
          <div className="eject flex justify-center gap-2 bg-white p-3 shadow-[0_0_0_1px_var(--color-line),0_12px_24px_-10px_rgb(17_24_43/.35)]">
            {Array.from({ length: Math.min(4, school.copies) }).map((_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={photo} alt="" className="aspect-[35/45] min-w-0 max-w-24 flex-1 object-cover" />
            ))}
          </div>
        </div>
      </div>
      ) : null}
      <h2 className="mt-4 flex items-center justify-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <span className="pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ok text-white"><ICheck /></span> {wave ? "Commande enregistrée" : "Demande envoyée"}
      </h2>
      {wave ? (
        <>
          <div className="mt-6 rounded-xl border border-line p-5">
            <div className="text-muted">À payer avec Wave</div>
            <div data-total className="text-4xl font-extrabold tracking-tight">{fcfa(done.amount)}</div>
            {wave.link ? <a href={payLink(wave.link, done.amount)} className="btn mt-4 min-h-13 w-full bg-wave text-lg text-[#04263a] hover:brightness-95">Payer avec Wave</a> : null}
            {wave.number ? (
              <button type="button" onClick={() => onCopy(wave.number.replace(/\s/g, ""))} className="btn btn-ghost mt-3 w-full">{wave.link ? "Ou envoyez au " : ""}{wave.number} <ICopy className="h-4 w-4" /></button>
            ) : null}
            {wave.name ? <p className="mt-3 text-sm text-muted">Le compte Wave s&apos;appelle {wave.name}.</p> : null}
          </div>
          <p className="mx-auto mt-5 max-w-md text-lg text-muted">
            Déjà payé&nbsp;? C&apos;est terminé. {done.pickup ? `Nous vous appelons dès que vos photos sont prêtes. Retrait : ${done.pickup}.` : "Gardez votre téléphone allumé, nous vous appelons pour la livraison."}
          </p>
        </>
      ) : <p className="mx-auto mt-3 max-w-md text-lg text-muted">Votre photo va être contrôlée puis imprimée. Vous récupérerez vos tirages auprès de {school.name}.</p>}
      <div className="mt-7 rounded-xl bg-brand-50 p-5">
        <div className="font-semibold text-muted">Votre code de suivi</div>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <span data-ref className="select-all whitespace-nowrap text-4xl font-extrabold tracking-wide tabular-nums text-brand">{done.ref}</span>
          <button type="button" onClick={() => onCopy(done.ref)} className="btn btn-ghost btn-sm">
            {copied ? <><ICheck className="h-4 w-4" /> Copié</> : <><ICopy className="h-4 w-4" /> Copier</>}
          </button>
        </div>
        <p className="mt-3 text-sm text-muted">Faites une capture de cet écran pour garder votre code.</p>
      </div>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <a href={`/suivi?code=${done.ref}`} className={`btn min-h-12 ${wave ? "btn-ghost" : "btn-primary"}`}>Suivre ma demande</a>
        <button type="button" className="btn btn-ghost min-h-12" onClick={() => { try { sessionStorage.removeItem(ORDER); } catch {} location.reload(); }}>{wave ? "Commander d'autres photos" : "Envoyer une autre photo"}</button>
      </div>
    </div>
  );
}
