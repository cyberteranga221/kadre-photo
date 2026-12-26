"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ICheck, IGrid, IInbox, IList, ISearch, IX } from "@/components/Icons";
import { useAdmin } from "./store";
import { Badge, EASE, Empty, PageHead, Photo } from "./ui";
import { ST, fcfa, origin, plural, when, type Row, type Status } from "./shared";

const FILTERS = ["pending", "approved", "printed", "delivered", "rejected", "all"] as const;
type Filter = Status | "all";
const EXPRESS = "express"; // valeur du filtre d'écoles pour les photos urgentes
const PAGE = 48;

export default function Requests() {
  const { rows, schools, loading, byId, doubles, bulk, print, printing, open } = useAdmin();
  // Les filtres vivent dans l'adresse : retour arrière et liens depuis les autres pages.
  const params = useSearchParams();
  const wanted = params.get("statut") as Filter;
  const filter: Filter = FILTERS.includes(wanted) ? wanted : "pending";
  const from = params.get("ecole") || "";
  const go = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    window.history.replaceState(null, "", `?${p}`);
    setSel(new Set());
    setMax(PAGE);
  };
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [max, setMax] = useState(PAGE);
  const [table, setTable] = useState(false);
  useEffect(() => setTable(localStorage.getItem("sp-view") === "list"), []);
  const view = (t: boolean) => { setTable(t); localStorage.setItem("sp-view", t ? "list" : "grid"); };

  const scoped = useMemo(() => rows.filter((r) => !from || (from === EXPRESS ? r.kind === "express" : r.school_id === from)), [rows, from]);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { pending: 0, approved: 0, printed: 0, delivered: 0, rejected: 0, all: scoped.length };
    for (const r of scoped) c[r.status]++;
    return c;
  }, [scoped]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const found = scoped.filter((r) => (filter === "all" || r.status === filter) &&
      (!s || `${r.first_name} ${r.last_name} ${r.first_name} ${r.ref} ${r.wave_txn || ""} ${r.phone}`.toLowerCase().includes(s)));
    // Les photos urgentes passent devant.
    return [...found.filter((r) => r.kind === "express"), ...found.filter((r) => r.kind !== "express")];
  }, [scoped, filter, q]);
  const shown = list.slice(0, max);
  const ids = list.map((r) => r.id);
  const picked = rows.filter((r) => sel.has(r.id));
  const printable = picked.filter((r) => r.status === "approved" || r.status === "printed");
  const express = rows.some((r) => r.kind === "express");
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const run = async (s: Status) => { await bulk([...sel], s); setSel(new Set()); };

  const flags = (r: Row) => (
    <>
      {r.kind === "express" ? <span className="rounded-md bg-brand px-2 py-0.5 text-white">Urgent</span> : null}
      {r.kind === "express" && r.status === "pending" && !r.wave_txn ? <span className="rounded-md bg-warn-50 px-2 py-0.5 text-warn">Paiement ?</span> : null}
      {r.status === "pending" && doubles.has(r.id) ? <span className="rounded-md bg-danger px-2 py-0.5 text-white">Doublon ?</span> : null}
      {r.status === "pending" && !r.face_detected ? <span className="rounded-md bg-warn-50 px-2 py-0.5 text-warn">Visage ?</span> : null}
    </>
  );
  const box = (r: Row) => (
    <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand" checked={sel.has(r.id)} aria-label={`Sélectionner ${r.first_name} ${r.last_name}`} onChange={() => toggle(r.id)} />
  );

  return (
    <>
      <PageHead title="Demandes" sub="Contrôle chaque photo, puis valide-la pour l'envoyer à l'impression.">
        {counts.pending ? (
          <button className="btn btn-primary" onClick={() => { const p = scoped.filter((r) => r.status === "pending"); const o = [...p.filter((r) => r.kind === "express"), ...p.filter((r) => r.kind !== "express")]; open(o[0].id, o.map((r) => r.id)); }}>
            <ICheck /> Commencer le contrôle
          </button>
        ) : null}
      </PageHead>

      <div className="box">
        <div role="group" aria-label="Statut" className="flex gap-1 overflow-x-auto border-b border-line px-3 [scrollbar-width:none]">
          {FILTERS.filter((f) => f !== "delivered" || express).map((f) => (
            <button key={f} onClick={() => go("statut", f)} aria-pressed={filter === f}
              className={`relative flex min-h-13 shrink-0 items-center gap-2 px-3 text-sm font-semibold transition-colors ${filter === f ? "text-brand" : "text-muted hover:text-ink"}`}>
              {f === "all" ? "Toutes" : ST[f].label}
              <span className={`rounded-md px-1.5 text-xs leading-5 tabular-nums ${filter === f ? "bg-brand-50" : "bg-paper"}`}>{counts[f]}</span>
              {filter === f ? <motion.span layoutId="status" className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-brand" transition={{ duration: 0.25, ease: EASE }} /> : null}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-0 flex-1 basis-60">
            <ISearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input type="search" aria-label="Filtrer la liste" value={q} onChange={(e) => { setQ(e.target.value); setMax(PAGE); }} placeholder="Nom, téléphone ou code" className="field field-sm pl-10" />
          </div>
          <select aria-label="Provenance" value={from} onChange={(e) => go("ecole", e.target.value)} className="field field-sm flex-1 basis-48 font-semibold sm:max-w-64">
            <option value="">Toutes les écoles</option>
            {express ? <option value={EXPRESS}>Photos urgentes</option> : null}
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <div role="group" aria-label="Affichage" className="flex rounded-lg border border-[#aab1c2] p-0.5 max-sm:hidden">
            {([[false, IGrid, "Photos"], [true, IList, "Liste"]] as const).map(([t, I, name]) => (
              <button key={name} onClick={() => view(t)} aria-pressed={table === t} aria-label={name} title={name} className={`grid h-9 w-10 place-items-center rounded-md transition-colors ${table === t ? "bg-brand text-white" : "text-muted hover:text-ink"}`}><I /></button>
            ))}
          </div>
        </div>

        {list.length ? (
          <div className="flex min-h-11 items-center justify-between border-t border-line px-4 text-sm text-muted">
            <span>{plural(list.length, "demande")}</span>
            <button className="py-2 font-semibold text-brand hover:underline" onClick={() => setSel(sel.size === list.length ? new Set() : new Set(ids))}>
              {sel.size === list.length ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-2 gap-4 p-4 pt-0 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton aspect-[35/52] rounded-lg" />)}
          </div>
        ) : !list.length ? (
          <div className="border-t border-line">
            <Empty I={q ? ISearch : filter === "pending" ? ICheck : IInbox} title={q ? "Aucun résultat" : filter === "pending" ? "Toutes les demandes sont traitées" : "Aucune demande ici"}>
              {q ? "Essaie un autre nom, téléphone ou code." : "Les nouvelles demandes apparaissent ici automatiquement."}
            </Empty>
          </div>
        ) : table ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[0.9375rem]">
              <thead className="border-y border-line bg-paper text-sm text-muted">
                <tr><th className="w-12 py-2.5 pl-4"><span className="sr-only">Choisir</span></th>{["Nom", "Provenance", "Téléphone", "Montant", "Reçue le", "Statut"].map((t) => <th key={t} className="px-3 py-2.5 font-semibold">{t}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr key={r.id} data-row className={`cursor-pointer transition-colors ${sel.has(r.id) ? "bg-brand-50" : "hover:bg-paper"}`} onClick={() => open(r.id, ids)}>
                    <td className="pl-4" onClick={(e) => e.stopPropagation()}>{box(r)}</td>
                    <td className="px-3 py-2">
                      <button className="flex items-center gap-3 text-left" aria-label={`Ouvrir la demande de ${r.first_name} ${r.last_name}`}>
                        <Photo r={r} className="w-8 rounded" /><span><b className="block whitespace-nowrap">{r.last_name} {r.first_name}</b><span className="flex gap-1 text-[0.6875rem] font-bold">{flags(r)}</span></span>
                      </button>
                    </td>
                    <td className="max-w-56 truncate px-3 text-muted">{origin(r, byId.get(r.school_id || ""))}</td>
                    <td className="whitespace-nowrap px-3 tabular-nums">{r.phone}</td>
                    <td className="whitespace-nowrap px-3 tabular-nums">{fcfa(r.amount_fcfa)}</td>
                    <td className="whitespace-nowrap px-3 text-muted">{when(r.created_at)}</td>
                    <td className="whitespace-nowrap px-3"><Badge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul data-list className="grid grid-cols-2 gap-4 p-4 pt-0 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((r) => (
                <motion.li key={r.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={{ duration: 0.28, ease: EASE }}
                  className={`group overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-lg hover:shadow-ink/8 ${sel.has(r.id) ? "border-brand ring-2 ring-brand" : "border-line"}`}>
                  <button className="relative block w-full overflow-hidden" onClick={() => open(r.id, ids)} aria-label={`Ouvrir la demande de ${r.first_name} ${r.last_name}`}>
                    <Photo r={r} className="w-full" />
                    <span className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1 text-xs font-bold">{flags(r)}{filter === "all" ? <Badge status={r.status} /> : null}</span>
                  </button>
                  <label className="flex cursor-pointer items-start gap-2.5 p-3">
                    {box(r)}
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-bold">{r.last_name} {r.first_name}</span>
                      <span className="block truncate text-muted">{origin(r, byId.get(r.school_id || ""))}</span>
                      <span className="block text-muted">{when(r.created_at)}</span>
                    </span>
                  </label>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
        {list.length > max ? <div className="border-t border-line p-4 text-center"><button className="btn btn-ghost" onClick={() => setMax(max + PAGE)}>Afficher la suite ({list.length - max})</button></div> : null}
      </div>

      <AnimatePresence>
        {sel.size ? (
          <motion.div initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}
            className="sticky bottom-20 z-30 mx-auto mt-5 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl bg-ink p-2.5 pl-5 text-white shadow-2xl lg:bottom-6">
            <b className="mr-2 text-sm tabular-nums">{sel.size} sélectionnée{sel.size > 1 ? "s" : ""}</b>
            <button className="btn btn-sm bg-white text-ink" onClick={() => run("approved")}><ICheck className="h-4 w-4" /> Valider</button>
            <button className="btn btn-sm bg-white text-ink" disabled={!printable.length || printing} onClick={() => print(printable.map((r) => r.id), false)}>PDF ({printable.length})</button>
            <button className="btn btn-sm border-white/40 hover:bg-white/10" onClick={() => run("pending")}>Remettre à vérifier</button>
            <button className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10" onClick={() => setSel(new Set())} aria-label="Annuler la sélection"><IX /></button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
