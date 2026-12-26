"use client";

import { useEffect, useState } from "react";
import { IArrowLeft, IArrowRight, ICheck, IPhone, ITrash, IX } from "@/components/Icons";
import { whatsapp } from "@/lib/site";
import { ST, fcfa, origin, plural, when, type Row, type School, type Status } from "./shared";

export default function Detail({
  r, school, double, pos, total, onClose, onStatus, onDelete, onNext, onPrev,
}: {
  r: Row; school?: School; double: boolean; pos: number; total: number; onClose: () => void;
  onStatus: (r: Row, s: Status, reason?: string) => Promise<void>; onDelete: (r: Row) => void; onNext: () => void; onPrev: () => void;
}) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => { setRejecting(false); setReason(""); setZoom(false); }, [r.id]);
  const icon = "grid h-11 w-11 place-items-center rounded-lg hover:bg-paper disabled:opacity-30";
  return (
    <div className="animate-fade fixed inset-0 z-40 flex items-end justify-end bg-ink/50 md:items-stretch" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`${r.last_name} ${r.first_name}`} onClick={(e) => e.stopPropagation()}
        className="animate-drawer flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-xl bg-white md:max-h-none md:w-[600px] md:rounded-none">
        <div className="flex items-center justify-between gap-3 border-b border-line py-3 pl-5 pr-2">
          <div className="min-w-0">
            <div className="truncate text-lg font-extrabold">{r.last_name} {r.first_name}</div>
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold ${ST[r.status].cls}`}>{ST[r.status].label}</span>
              <span className="truncate">{origin(r, school)}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center">
            <button onClick={onPrev} disabled={pos <= 0} className={icon} aria-label="Demande précédente"><IArrowLeft /></button>
            <button onClick={onNext} disabled={pos >= total - 1} className={icon} aria-label="Demande suivante"><IArrowRight /></button>
            <button onClick={onClose} className={icon} aria-label="Fermer"><IX /></button>
          </div>
        </div>

        <div key={r.id} className="flex-1 overflow-auto p-5">
          {double ? (
            <p className="mb-4 rounded-lg bg-danger-50 p-3 text-sm font-semibold text-danger">Doublon possible : une autre demande a le même nom ou le même téléphone.</p>
          ) : null}
          {!r.face_detected ? (
            <p className="mb-4 rounded-lg bg-warn-50 p-3 text-sm font-semibold text-warn">Le visage n&apos;a pas été trouvé automatiquement. Regarde bien le cadrage.</p>
          ) : null}
          <div className={`grid gap-4 ${r.receipt_id ? "grid-cols-2" : "sm:grid-cols-[230px_1fr]"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/admin/file/${r.photo_id}`} alt="Photo de l'élève" className="mx-auto aspect-[35/45] w-full max-w-[260px] rounded bg-paper object-cover ring-1 ring-line" />
            {r.receipt_id ? (
              <button onClick={() => setZoom(true)} aria-label="Agrandir le reçu Wave">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/admin/file/${r.receipt_id}`} alt="Reçu Wave" className="aspect-[35/45] w-full rounded bg-paper object-contain ring-1 ring-line hover:ring-brand" />
              </button>
            ) : <Infos r={r} />}
          </div>
          {r.receipt_id ? <div className="mt-4"><Infos r={r} /></div> : null}
          {r.reject_reason ? <p className="mt-4 rounded-lg bg-danger-50 p-3 text-sm text-danger"><b>Motif du refus.</b> {r.reject_reason}</p> : null}
          <p className="mt-4 text-sm text-muted">
            {r.wave_txn
              ? "Vérifie dans Wave Business que ce montant et cet identifiant apparaissent bien."
              : "L'école encaisse. Avant de valider, vérifie que cet élève est bien sur la liste de l'école."}
          </p>
          <button className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-danger hover:underline" onClick={() => onDelete(r)}>
            <ITrash className="h-4 w-4" /> Supprimer définitivement
          </button>
        </div>

        <div className="border-t border-line p-4">
          {rejecting ? (
            <div className="space-y-3">
              <input className="field" aria-label="Motif du refus" placeholder="Motif, par exemple : photo floue" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
              <div className="flex gap-2">
                <button className="btn flex-1 bg-danger text-white" onClick={async () => { await onStatus(r, "rejected", reason); onNext(); }}>Confirmer le refus</button>
                <button className="btn btn-ghost" onClick={() => setRejecting(false)}>Annuler</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {r.status === "pending" || r.status === "rejected" ? (
                <button className="btn btn-primary flex-[2]" onClick={async () => { await onStatus(r, "approved"); onNext(); }}><ICheck /> Valider</button>
              ) : null}
              {r.kind === "express" && r.status === "printed" ? (
                <button className="btn btn-primary flex-[2]" onClick={() => onStatus(r, "delivered")}><ICheck /> {r.delivery_zone ? "Marquer comme livrée" : "Marquer comme retirée"}</button>
              ) : null}
              {r.status !== "rejected" && r.status !== "delivered" ? <button className="btn btn-ghost flex-1 text-danger" onClick={() => setRejecting(true)}>Refuser</button> : null}
              {r.status !== "pending" ? <button className="btn btn-ghost flex-1" onClick={() => onStatus(r, "pending")}>Remettre à vérifier</button> : null}
            </div>
          )}
        </div>
      </div>

      {zoom && r.receipt_id ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" onClick={(e) => { e.stopPropagation(); setZoom(false); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/admin/file/${r.receipt_id}`} alt="Reçu Wave" className="max-h-full max-w-full object-contain" />
        </div>
      ) : null}
    </div>
  );
}

function Infos({ r }: { r: Row }) {
  const items: [string, React.ReactNode][] = [
    ["Téléphone", <a key="t" className="inline-flex items-center gap-1.5 text-brand hover:underline" href={`tel:${r.phone}`}><IPhone className="h-4 w-4" />{r.phone}</a>],
    ...(r.kind === "express" ? [
      ["WhatsApp", <a key="wa" className="text-brand hover:underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp(r.phone)}`}>Écrire au client</a>],
      r.delivery_zone ? ["Livraison", `${r.delivery_zone}, ${r.delivery_address}`] : ["Livraison", "Le client vient retirer"],
    ] as [string, React.ReactNode][] : []),
    ["Commande", plural(r.copies, "photo")],
    [r.wave_txn ? "Payé par Wave" : "Dû par l'école", fcfa(r.amount_fcfa)],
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
