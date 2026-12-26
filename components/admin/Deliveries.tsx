"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IChat, ICheck, IPhone, IPin, ITruck } from "@/components/Icons";
import { whatsapp } from "@/lib/site";
import { useAdmin } from "./store";
import { Badge, EASE, Empty, PageHead, Photo } from "./ui";
import { fcfa, plural, when, type Row } from "./shared";

export default function Deliveries() {
  const { rows, loading, open, setStatus } = useAdmin();
  const all = useMemo(() => rows.filter((r) => r.kind === "express" && r.status !== "rejected").reverse(), [rows]); // la plus ancienne d'abord
  const cols = [
    { t: "En préparation", d: "À vérifier ou à imprimer", list: all.filter((r) => r.status === "pending" || r.status === "approved") },
    { t: "À remettre", d: "Imprimées, à livrer ou à retirer", list: all.filter((r) => r.status === "printed") },
    { t: "Terminées", d: "Les 20 dernières", list: all.filter((r) => r.status === "delivered").reverse().slice(0, 20) },
  ];
  const card = (r: Row, ids: string[]) => (
    <motion.li key={r.id} layout layoutId={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="rounded-xl border border-line bg-white p-4">
      <button onClick={() => open(r.id, ids)} className="flex w-full items-start gap-3 text-left" aria-label={`Ouvrir la demande de ${r.first_name} ${r.last_name}`}>
        <Photo r={r} className="w-12 shrink-0 rounded" />
        <span className="min-w-0 flex-1">
          <b className="block truncate">{r.last_name} {r.first_name}</b>
          <span className="block text-sm text-muted">{plural(r.copies, "photo")}, {fcfa(r.amount_fcfa)}</span>
          <span className="block text-sm text-muted">{when(r.created_at)}</span>
        </span>
        {r.status === "pending" || r.status === "approved" ? <Badge status={r.status} /> : null}
      </button>
      <p className="mt-3 flex items-start gap-2 text-[0.9375rem]"><IPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{r.delivery_zone ? <span><b>{r.delivery_zone}</b>, {r.delivery_address}</span> : <b>Vient retirer sur place</b>}</p>
      {r.status !== "delivered" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn btn-ghost btn-sm" href={`tel:${r.phone}`}><IPhone className="h-4 w-4" /> Appeler</a>
          <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp(r.phone)}`}><IChat className="h-4 w-4" /> WhatsApp</a>
          {r.status === "printed" ? <button className="btn btn-primary btn-sm flex-1" onClick={() => setStatus(r, "delivered")}><ICheck className="h-4 w-4" /> {r.delivery_zone ? "Livrée" : "Retirée"}</button> : null}
        </div>
      ) : null}
    </motion.li>
  );
  return (
    <>
      <PageHead title="Livraisons" sub="Les commandes de photos urgentes, de la réception à la remise." />
      {loading ? <div className="skeleton h-72 rounded-xl" /> : !all.length ? (
        <div className="box"><Empty I={ITruck} title="Aucune commande urgente" action={<Link href="/admin/reglages#urgent" className="btn btn-primary">Régler les photos urgentes</Link>}>Mets ton prix et tes quartiers, puis ouvre la page. Les commandes arriveront ici.</Empty></div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          {cols.map((c) => (
            <section key={c.t} aria-label={c.t} className="min-w-0">
              <div className="mb-3 flex items-baseline justify-between border-b-2 border-ink pb-2">
                <h2 className="font-bold">{c.t} <span className="ml-1 font-semibold text-muted tabular-nums">{c.list.length}</span></h2>
                <span className="text-sm text-muted">{c.d}</span>
              </div>
              <ul className="space-y-3"><AnimatePresence mode="popLayout">{c.list.map((r) => card(r, c.list.map((x) => x.id)))}</AnimatePresence></ul>
              {!c.list.length ? <p className="py-6 text-center text-muted">Rien pour l&apos;instant</p> : null}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
