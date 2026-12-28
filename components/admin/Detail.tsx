"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IArrowLeft, IArrowRight, IChat, ICheck, IPhone, ITrash, IX } from "@/components/Icons";
import { NO_PAYMENT, rejectMessage, whatsapp } from "@/lib/site";
import { Badge, EASE, Photo } from "./ui";
import { fcfa, origin, plural, when, type Row, type School, type Status } from "./shared";

/** Contrôle d'une demande. Au clavier : V valider, R refuser, flèches pour passer d'une demande à l'autre. */
export default function Detail({ r, ids, rows, school, double, onGo, onStatus, onDelete }: {
  r: Row; ids: string[]; rows: Row[]; school?: School; double: boolean;
  onGo: (id: string | null) => void; onStatus: (r: Row, s: Status, reason?: string) => Promise<boolean>; onDelete: (r: Row) => void;
}) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [desk] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const box = useRef<HTMLDivElement>(null);
  const alive = ids.filter((id) => rows.some((x) => x.id === id));
  const pos = alive.indexOf(r.id);
  const prev = alive[pos - 1], next = alive[pos + 1];
  const nextPhoto = rows.find((x) => x.id === next)?.photo_id;

  useEffect(() => { setRejecting(false); setReason(""); setZoom(false); }, [r.id]);
  useEffect(() => { if (nextPhoto) new Image().src = `/api/admin/file/${nextPhoto}`; }, [nextPhoto]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  const can = {
    approve: r.status === "pending" || r.status === "rejected",
    reject: r.status !== "rejected" && r.status !== "delivered",
    deliver: r.kind === "express" && r.status === "printed",
  };
  const act = (s: Status, why?: string) => { onStatus(r, s, why); onGo(next ?? null); };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if ([...document.querySelectorAll("[data-layer]")].pop() !== box.current) return;
    if (e.key === "Escape") return zoom ? setZoom(false) : rejecting ? setRejecting(false) : onGo(null);
    if (e.key === "Tab") {
      const all = [...box.current!.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input")];
      const a = document.activeElement;
      if (e.shiftKey ? a === all[0] || a === box.current : a === all[all.length - 1]) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "ArrowRight" && next) onGo(next);
    if (e.key === "ArrowLeft" && prev) onGo(prev);
    if (e.key.toLowerCase() === "v" && can.approve) act("approved");
    if (e.key.toLowerCase() === "r" && can.reject) { e.preventDefault(); setRejecting(true); }
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e);
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  const off = desk ? { x: "100%" } : { y: "100%" };
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch" exit={{ pointerEvents: "none" }}>
      <motion.div className="absolute inset-0 bg-ink/50" onClick={() => onGo(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div ref={box} data-layer tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${r.last_name} ${r.first_name}`}
        initial={off} animate={{ x: 0, y: 0 }} exit={off} transition={{ duration: 0.32, ease: EASE }}
        className="relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl outline-none md:max-h-none md:w-[620px] md:rounded-none">
        <div className="flex min-h-16 items-center justify-between gap-3 border-b border-line pl-5 pr-2">
          <p className="text-sm font-semibold text-muted tabular-nums">Demande {pos + 1} sur {alive.length}</p>
          <div className="flex shrink-0 items-center">
            <button onClick={() => prev && onGo(prev)} disabled={!prev} className="icon-btn" aria-label="Demande précédente"><IArrowLeft /></button>
            <button onClick={() => next && onGo(next)} disabled={!next} className="icon-btn" aria-label="Demande suivante"><IArrowRight /></button>
            <button onClick={() => onGo(null)} className="icon-btn" aria-label="Fermer"><IX /></button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
          <motion.div key={r.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, ease: EASE }} className="p-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-2xl font-extrabold tracking-tight">{r.last_name} {r.first_name}</h2>
              <Badge status={r.status} />
            </div>
            <p className="mt-0.5 text-muted">{origin(r, school)}</p>

            {double ? <Note cls="bg-danger-50 text-danger">Doublon possible : une autre demande a le même nom ou le même téléphone.</Note> : null}
            {r.kind === "express" && !r.wave_txn && r.status === "pending" ? <Note cls="bg-warn-50 text-warn">Avant de valider, vérifie dans Wave que {fcfa(r.amount_fcfa)} sont bien arrivés. Numéro donné : {r.phone}.</Note> : null}
            {!r.face_detected ? <Note cls="bg-warn-50 text-warn">Le visage n&apos;a pas été trouvé automatiquement. Regarde bien le cadrage.</Note> : null}
            {r.reject_reason ? <Note cls="bg-danger-50 text-danger">Motif du refus : {r.reject_reason}</Note> : null}

            <div className={`mt-5 grid gap-5 ${r.receipt_id ? "grid-cols-2" : "sm:grid-cols-[240px_1fr]"}`}>
              <div className="relative mx-auto w-full max-w-[280px] self-start overflow-hidden rounded-lg ring-1 ring-ink/15">
                <Photo r={r} eager className="w-full" />
                {/* Repère de cadrage : le visage doit remplir l'ovale. */}
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 35 45" aria-hidden="true">
                  <ellipse cx="17.500" cy="19" rx="8.200" ry="10.800" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth=".25" strokeDasharray="1 .8" />
                </svg>
              </div>
              {r.receipt_id ? (
                <button onClick={() => setZoom(true)} aria-label="Agrandir le reçu Wave" className="self-start overflow-hidden rounded-lg ring-1 ring-ink/15 transition hover:ring-2 hover:ring-brand">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/admin/file/${r.receipt_id}`} alt="Reçu Wave" className="aspect-[35/45] w-full bg-paper object-contain" />
                </button>
              ) : <Infos r={r} />}
            </div>
            {r.receipt_id ? <div className="mt-5"><Infos r={r} /></div> : null}

            <div className="mt-5 flex flex-wrap gap-2">
              <a className="btn btn-ghost btn-sm" href={`tel:${r.phone}`}><IPhone className="h-4 w-4" /> Appeler</a>
              <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp(r.phone)}${r.status === "rejected" ? `?text=${encodeURIComponent(rejectMessage(r, school))}` : ""}`}><IChat className="h-4 w-4" /> {r.status === "rejected" ? "Prévenir sur WhatsApp" : "WhatsApp"}</a>
              <button className="btn btn-sm text-danger hover:bg-danger-50 sm:ml-auto" onClick={() => onDelete(r)}><ITrash className="h-4 w-4" /> Supprimer</button>
            </div>
            <p className="mt-5 text-sm text-muted">
              {r.kind === "express" && !r.wave_txn
                ? "Le client peut avoir payé avec un autre numéro. Si tu ne trouves pas le paiement, appelle avant d'imprimer."
                : r.wave_txn
                ? "Vérifie dans Wave Business que ce montant et cet identifiant apparaissent bien."
                : "L'école encaisse. Avant de valider, vérifie que cet élève est bien sur la liste de l'école."}
            </p>
          </motion.div>
        </div>

        <div className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {rejecting ? (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act("rejected", reason); }}>
              <div className="flex flex-wrap gap-2">
                {["Photo floue", "Visage mal cadré", "Fond trop chargé", NO_PAYMENT].map((t) => (
                  <button key={t} type="button" onClick={() => setReason(t)} aria-pressed={reason === t}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${reason === t ? "border-brand bg-brand-50 text-brand" : "border-line hover:bg-paper"}`}>{t}</button>
                ))}
              </div>
              <input className="field" aria-label="Motif du refus" placeholder="Motif, montré à la personne" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
              <div className="flex gap-2">
                <button className="btn flex-1 bg-danger text-white hover:brightness-90">Confirmer le refus</button>
                <button type="button" className="btn btn-ghost" onClick={() => setRejecting(false)}>Annuler</button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              {can.approve ? <button className="btn btn-primary flex-[2]" onClick={() => act("approved")}><ICheck /> Valider <kbd className="kbd">V</kbd></button> : null}
              {can.deliver ? <button className="btn btn-primary flex-[2]" onClick={() => onStatus(r, "delivered")}><ICheck /> {r.delivery_zone ? "Marquer comme livrée" : "Marquer comme retirée"}</button> : null}
              {can.reject ? <button className="btn btn-ghost flex-1 text-danger" onClick={() => setRejecting(true)}>Refuser <kbd className="kbd">R</kbd></button> : null}
              {r.status !== "pending" ? <button className="btn btn-ghost flex-1" onClick={() => onStatus(r, "pending")}>Remettre à vérifier</button> : null}
            </div>
          )}
        </div>

        <AnimatePresence>
          {zoom && r.receipt_id ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-10 grid place-items-center bg-black/90 p-4" onClick={() => setZoom(false)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/admin/file/${r.receipt_id}`} alt="Reçu Wave en grand" className="max-h-full max-w-full object-contain" />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

function Note({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <p className={`mt-4 rounded-lg p-3 text-sm font-semibold ${cls}`}>{children}</p>;
}

function Infos({ r }: { r: Row }) {
  const items: [string, React.ReactNode][] = [
    ["Téléphone", r.phone],
    ...(r.kind === "express" ? [["Livraison", r.delivery_zone ? `${r.delivery_zone}, ${r.delivery_address}` : "Le client vient retirer"] as [string, string]] : []),
    ["Commande", plural(r.copies, "photo")],
    [r.kind === "express" && !r.wave_txn && r.status === "pending" ? "À recevoir par Wave" : r.wave_txn || r.kind === "express" ? "Payé par Wave" : "Dû par l'école", fcfa(r.amount_fcfa)],
    ...(r.wave_txn ? [["Transaction", <span key="w" className="break-all">{r.wave_txn}</span>] as [string, React.ReactNode]] : []),
    ["Envoyée le", when(r.created_at)],
    ["Code de suivi", r.ref],
  ];
  return (
    <dl className="self-start divide-y divide-line border-y border-line">
      {items.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
          <dt className="shrink-0 text-muted">{k}</dt>
          <dd className="text-right font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
