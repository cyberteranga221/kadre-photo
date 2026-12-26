"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { URGENT } from "@/lib/sheet";
import Detail from "./Detail";
import { Confirm, EASE, type Ask } from "./ui";
import { api, type Payment, type Row, type School, type Status } from "./shared";

type Toast = { m: string; k: number; undo?: () => void };
type Store = {
  rows: Row[]; schools: School[]; payments: Payment[]; loading: boolean;
  byId: Map<string, School>; doubles: Set<string>;
  load: () => Promise<void>;
  flash: (m: string, undo?: () => void) => void;
  ask: (a: Ask) => Promise<boolean>;
  setStatus: (r: Row, s: Status, reason?: string) => Promise<boolean>;
  bulk: (ids: string[], s: Status) => Promise<void>;
  print: (ids: string[], mark: boolean) => Promise<boolean>;
  printing: boolean;
  /** Ouvre une demande ; ids : les demandes que les flèches parcourent. */
  open: (id: string, ids: string[]) => void;
  /** Nom du groupe sur la feuille d'impression. */
  group: (r: Row) => string;
};

const Ctx = createContext<Store | null>(null);
export const useAdmin = () => useContext(Ctx)!;

const DONE: Record<Status, string> = {
  approved: "Photo validée", rejected: "Demande refusée", delivered: "Commande terminée", printed: "Marquée comme imprimée", pending: "Remise à vérifier",
};

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast | null>(null);
  const [asking, setAsking] = useState<(Ask & { done: (ok: boolean) => void }) | null>(null);
  const [view, setView] = useState<{ id: string; ids: string[] } | null>(null);
  const [printing, setPrinting] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const edits = useRef(0); // une réponse partie avant une modification est ignorée

  const flash = useCallback((m: string, undo?: () => void) => {
    const k = Date.now() + Math.random();
    setToast({ m, k, undo });
    setTimeout(() => setToast((t) => (t?.k === k ? null : t)), undo ? 6000 : 3500);
  }, []);
  const ask = useCallback((a: Ask) => new Promise<boolean>((res) => setAsking({ ...a, done: (ok) => { setAsking(null); res(ok); } })), []);

  const load = useCallback(async () => {
    const at = edits.current;
    const [a, b] = await Promise.all([
      api<{ rows: Row[] }>("/api/admin/submissions"),
      api<{ schools: School[]; payments: Payment[] }>("/api/admin/schools"),
    ]);
    if (at !== edits.current) return;
    if (b.data) { setSchools(b.data.schools); setPayments(b.data.payments); }
    if (!a.data) return;
    const list = a.data.rows;
    const fresh = known.current ? list.filter((x) => !known.current!.has(x.id)).length : 0;
    if (fresh) flash(fresh > 1 ? `${fresh} nouvelles demandes` : "1 nouvelle demande");
    known.current = new Set(list.map((x) => x.id));
    setRows(list);
    setLoading(false);
  }, [flash]);

  useEffect(() => {
    load();
    // Page cachée : on ne demande rien, sinon le site croirait que tu regardes et n'enverrait pas d'e-mail.
    const look = () => { if (document.visibilityState === "visible") load(); };
    const t = setInterval(look, 15000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", look); };
  }, [load]);

  const byId = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);
  const group = useCallback((r: Row) => (r.kind === "express" ? URGENT : byId.get(r.school_id || "")?.name ?? ""), [byId]);

  /** Demandes d'une même école qui partagent un nom ou un téléphone (hors refusées). */
  const doubles = useMemo(() => {
    const by = new Map<string, string[]>();
    for (const r of rows) {
      if (r.status === "rejected") continue;
      const name = `${r.first_name} ${r.last_name}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
      for (const k of [`n:${name}`, `t:${r.phone.replace(/\D/g, "").slice(-9)}`].map((x) => `${r.school_id}|${x}`)) by.set(k, [...(by.get(k) || []), r.id]);
    }
    return new Set([...by.values()].filter((v) => v.length > 1).flat());
  }, [rows]);

  /** Affiche le changement tout de suite, puis revient en arrière si le serveur refuse. */
  const patch = useCallback((r: Row, status: Status, reason?: string) => {
    edits.current++;
    setRows((x) => x.map((y) => (y.id === r.id ? { ...y, status, reject_reason: reason || null } : y)));
    return api(`/api/admin/submissions/${r.id}`, "PATCH", { status, reason }).then(({ error }) => {
      edits.current++;
      if (!error) return true;
      setRows((x) => x.map((y) => (y.id === r.id ? r : y)));
      flash(error);
      return false;
    });
  }, [flash]);

  const setStatus = useCallback(async (r: Row, status: Status, reason?: string) => {
    const ok = await patch(r, status, reason);
    if (ok) flash(DONE[status], () => { patch(r, r.status, r.reject_reason || undefined).then((back) => back && flash("Changement annulé")); });
    return ok;
  }, [patch, flash]);

  const bulk = useCallback(async (ids: string[], status: Status) => {
    const { error } = await api("/api/admin/bulk", "POST", { ids, status });
    if (error) return flash(error);
    edits.current++;
    const set = new Set(ids);
    setRows((x) => x.map((y) => (set.has(y.id) ? { ...y, status, reject_reason: null } : y)));
    flash(ids.length > 1 ? `${ids.length} demandes mises à jour` : "Demande mise à jour");
  }, [flash]);

  const remove = useCallback(async (r: Row) => {
    if (!(await ask({ title: "Supprimer cette demande ?", body: `La demande de ${r.first_name} ${r.last_name} et sa photo seront effacées définitivement.`, action: "Supprimer" }))) return;
    const { error } = await api(`/api/admin/submissions/${r.id}`, "DELETE");
    if (error) return flash(error);
    edits.current++;
    setView(null);
    setRows((x) => x.filter((y) => y.id !== r.id));
    flash("Demande supprimée");
  }, [ask, flash]);

  const print = useCallback(async (ids: string[], markPrinted: boolean) => {
    setPrinting(true);
    try {
      const res = await fetch("/api/admin/pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, markPrinted }) });
      if (!res.ok) { flash((await res.json().catch(() => ({}))).error || "Le PDF n'a pas pu être créé."); return false; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || "photos.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (markPrinted) await load();
      flash("PDF prêt. Imprime-le en taille réelle (100 %).");
      return true;
    } catch {
      flash("Connexion impossible. Réessaie.");
      return false;
    } finally {
      setPrinting(false);
    }
  }, [flash, load]);

  const open = useCallback((id: string, ids: string[]) => setView({ id, ids }), []);
  const current = view ? rows.find((x) => x.id === view.id) : undefined;

  return (
    <Ctx.Provider value={{ rows, schools, payments, loading, byId, doubles, load, flash, ask, setStatus, bulk, print, printing, open, group }}>
      <MotionConfig reducedMotion="user">
        {children}
        <AnimatePresence>
          {view && current ? (
            <Detail key="detail" r={current} ids={view.ids} rows={rows} school={byId.get(current.school_id || "")} double={doubles.has(current.id)}
              onGo={(id) => setView(id ? { ...view, id } : null)} onStatus={setStatus} onDelete={remove} />
          ) : null}
        </AnimatePresence>
        <Confirm ask={asking} done={(ok) => asking?.done(ok)} />
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex justify-center px-4 lg:top-6">
          <AnimatePresence mode="popLayout">
            {toast ? (
              <motion.div key={toast.k} initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE }}
                className="pointer-events-auto flex min-h-12 items-center gap-4 rounded-xl bg-ink px-5 font-semibold text-white shadow-xl">
                <span className="py-3">{toast.m}</span>
                {toast.undo ? <button className="-mr-2 rounded-lg px-2 py-1.5 text-[#a9c0ff] hover:bg-white/10" onClick={() => { toast.undo!(); setToast(null); }}>Annuler</button> : null}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </Ctx.Provider>
  );
}
