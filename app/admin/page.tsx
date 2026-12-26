"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import {
  IArrowLeft, IArrowRight, IBan, ICheck, IClock, ICoins, IExternal, IGrid, IInbox, ILogout, IPhone,
  IPrinter, IRefresh, ISearch, ISettings, ITrash, IX,
} from "@/components/Icons";

type Status = "pending" | "approved" | "rejected" | "printed";
type Row = {
  id: string; ref: string; first_name: string; last_name: string; class_name: string; phone: string;
  wave_txn: string | null; amount_fcfa: number; copies: number; photo_id: string; receipt_id: string | null; face_detected: boolean;
  status: Status; reject_reason: string | null; created_at: string;
};
type Settings = {
  school_name: string; price_fcfa: number; online_payment: boolean; wave_number: string; wave_name: string; wave_link: string; offers: { copies: number; price: number }[]; classes: string[];
  copies_per_student: number; accepting: boolean; message: string;
};

const ST: Record<Status, { label: string; cls: string; dot: string }> = {
  pending: { label: "À vérifier", cls: "bg-sun-50 text-[#8a5a0b]", dot: "bg-sun" },
  approved: { label: "Validée", cls: "bg-brand-50 text-brand", dot: "bg-brand" },
  printed: { label: "Imprimée", cls: "bg-[#eceae3] text-muted", dot: "bg-muted" },
  rejected: { label: "Refusée", cls: "bg-[#fbe9e5] text-danger", dot: "bg-danger" },
};
const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " F";
const when = (d: string) =>
  new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
function ago(d: string) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return when(d);
}

/** Compteur animé. */
function useCount(target: number, ms = 700) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(a + (target - a) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<"list" | "settings">("list");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<number>(0);
  const [filter, setFilter] = useState<Status | "all">("pending");
  const [cls, setCls] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Row | null>(null);
  const [toast, setToast] = useState<{ m: string; k: number } | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [markPrinted, setMarkPrinted] = useState(true);
  const [, tickClock] = useState(0);
  const known = useRef<Set<string> | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const flash = useCallback((m: string) => {
    const k = Date.now();
    setToast({ m, k });
    setTimeout(() => setToast((t) => (t?.k === k ? null : t)), 2800);
  }, []);

  const load = useCallback(async () => {
    setSyncing(true);
    const r = await fetch("/api/admin/submissions", { cache: "no-store" }).catch(() => null);
    setSyncing(false);
    if (!r) return;
    if (r.status === 401) return router.replace("/admin/login");
    const d = await r.json();
    const list: Row[] = d.rows || [];
    if (known.current) {
      const fresh = list.filter((x) => !known.current!.has(x.id)).length;
      if (fresh) flash(`🔔 ${fresh} nouvelle${fresh > 1 ? "s" : ""} demande${fresh > 1 ? "s" : ""}`);
    }
    known.current = new Set(list.map((x) => x.id));
    setRows(list);
    setLoading(false);
    setLastSync(Date.now());
  }, [router, flash]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    const c = setInterval(() => tickClock((n) => n + 1), 5000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [load]);

  const classes = useMemo(() => [...new Set(rows.map((r) => r.class_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [rows]);
  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, printed: 0, rejected: 0, cash: 0, all: rows.length };
    for (const r of rows) {
      c[r.status]++;
      if (r.status === "approved" || r.status === "printed") c.cash += r.amount_fcfa;
    }
    return c;
  }, [rows]);
  /** Demandes qui partagent un nom ou un téléphone avec une autre (hors refusées). */
  const doubles = useMemo(() => {
    const by = new Map<string, string[]>();
    for (const r of rows) {
      if (r.status === "rejected") continue;
      const name = `n:${r.first_name} ${r.last_name}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
      for (const k of [name, `t:${r.phone.replace(/\D/g, "").slice(-9)}`]) by.set(k, [...(by.get(k) || []), r.id]);
    }
    return new Set([...by.values()].filter((v) => v.length > 1).flat());
  }, [rows]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === "all" || r.status === filter) &&
        (!cls || r.class_name === cls) &&
        (!s || `${r.first_name} ${r.last_name} ${r.ref} ${r.wave_txn || ""} ${r.phone}`.toLowerCase().includes(s)),
    );
  }, [rows, filter, cls, q]);

  async function setStatus(r: Row, status: Status, reason?: string) {
    const res = await fetch(`/api/admin/submissions/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reason }),
    });
    if (!res.ok) return flash("Erreur, réessaie.");
    setRows((x) => x.map((y) => (y.id === r.id ? { ...y, status, reject_reason: reason || null } : y)));
    flash(status === "approved" ? `✓ ${r.first_name} validé(e)` : status === "rejected" ? "Demande refusée" : "Remise à vérifier");
  }

  async function bulk(status: Status) {
    const ids = [...sel];
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, status }),
    });
    if (!res.ok) return flash("Erreur, réessaie.");
    setRows((x) => x.map((y) => (sel.has(y.id) ? { ...y, status } : y)));
    setSel(new Set());
    flash(`✓ ${ids.length} demande(s) mise(s) à jour`);
  }

  async function remove(r: Row) {
    if (!confirm(`Supprimer définitivement la demande de ${r.first_name} ${r.last_name} ? Cette action est irréversible.`)) return;
    const res = await fetch(`/api/admin/submissions/${r.id}`, { method: "DELETE" });
    if (!res.ok) return flash("Erreur, réessaie.");
    setRows((x) => x.filter((y) => y.id !== r.id));
    setOpen(null);
    flash("Demande supprimée");
  }

  async function downloadPdf(ids: string[]) {
    if (!ids.length) return flash("Aucune photo validée à imprimer.");
    setPdfBusy(true);
    try {
      const res = await fetch("/api/admin/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, markPrinted }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        return flash(d.error || "Erreur lors de la création du PDF.");
      }
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || "photos.pdf";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (markPrinted) await load();
      setSel(new Set());
      flash("🖨️ PDF prêt — imprime en taille réelle (100 %)");
    } finally {
      setPdfBusy(false);
    }
  }

  const toPrint = rows.filter((r) => r.status === "approved" && (!cls || r.class_name === cls));
  const photosToPrint = toPrint.reduce((n, r) => n + (r.copies || 1), 0);
  const sheets = Math.ceil(photosToPrint / 30);
  const selApproved = rows.filter((r) => sel.has(r.id) && (r.status === "approved" || r.status === "printed"));

  // Raccourcis clavier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!open) {
        if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
        return;
      }
      const i = list.findIndex((r) => r.id === open.id);
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight" && list[i + 1]) setOpen(list[i + 1]);
      if (e.key === "ArrowLeft" && list[i - 1]) setOpen(list[i - 1]);
      if (e.key.toLowerCase() === "v" && open.status !== "approved") {
        setStatus(open, "approved");
        if (list[i + 1]) setOpen(list[i + 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, list]);

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  const syncedAgo = lastSync ? Math.round((Date.now() - lastSync) / 1000) : 0;

  return (
    <div className="min-h-dvh md:pl-64">
      {/* ---------- Barre latérale ---------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-hidden bg-night p-4 text-white md:flex">
        <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-brand opacity-40 blur-[80px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-sun opacity-15 blur-[80px]" />
        <div className="relative px-2 py-2"><Logo sub="Administration" light /></div>
        <nav className="relative mt-8 space-y-1">
          <NavBtn active={tab === "list"} onClick={() => setTab("list")} icon={<IGrid className="h-5 w-5" />} label="Demandes" badge={counts.pending || undefined} />
          <NavBtn active={tab === "settings"} onClick={() => setTab("settings")} icon={<ISettings className="h-5 w-5" />} label="Réglages" />
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/60 transition hover:bg-white/5 hover:text-white">
            <IExternal className="h-5 w-5" /> Voir le site
          </a>
        </nav>
        <div className="relative mt-auto space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
            <div className="flex items-center gap-2 text-xs font-semibold text-white/50"><ICoins className="h-4 w-4" /> Encaissé (validé)</div>
            <CashValue n={counts.cash} />
          </div>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/60 transition hover:bg-white/5 hover:text-white">
            <ILogout className="h-5 w-5" /> Déconnexion
          </button>
        </div>
      </aside>

      {/* ---------- Barre mobile ---------- */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-night px-4 py-3 text-white md:hidden">
        <Logo light />
        <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
          {(["list", "settings"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${tab === t ? "bg-white text-ink" : "text-white/70"}`}>
              {t === "list" ? "Demandes" : "Réglages"}
            </button>
          ))}
        </div>
        <button onClick={logout} aria-label="Déconnexion" className="grid h-9 w-9 place-items-center rounded-xl bg-white/10"><ILogout className="h-4 w-4" /></button>
      </header>

      {tab === "settings" ? (
        <SettingsPanel flash={flash} />
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Tableau de bord</h1>
              <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                <span className={`h-2 w-2 rounded-full bg-emerald-500 ${syncing ? "pulse-dot" : ""}`} />
                En direct · {syncing ? "synchronisation…" : syncedAgo < 5 ? "à jour" : `mis à jour il y a ${syncedAgo} s`}
              </p>
            </div>
            <button onClick={load} className="btn btn-ghost px-3 py-2 text-sm"><IRefresh className={`h-4 w-4 ${syncing ? "animate-[spin_.8s_linear_infinite]" : ""}`} /> Actualiser</button>
          </div>

          {/* KPI */}
          <div className="stagger mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="À vérifier" n={counts.pending} total={counts.all} icon={<IClock className="h-5 w-5" />} tone="sun" active={filter === "pending"} onClick={() => setFilter("pending")} />
            <Kpi label="À imprimer" n={counts.approved} total={counts.all} icon={<ICheck className="h-5 w-5" />} tone="brand" active={filter === "approved"} onClick={() => setFilter("approved")} />
            <Kpi label="Imprimées" n={counts.printed} total={counts.all} icon={<IPrinter className="h-5 w-5" />} tone="ink" active={filter === "printed"} onClick={() => setFilter("printed")} />
            <Kpi label="Refusées" n={counts.rejected} total={counts.all} icon={<IBan className="h-5 w-5" />} tone="danger" active={filter === "rejected"} onClick={() => setFilter("rejected")} />
          </div>
          <div className="mt-3 rounded-2xl border border-line bg-white p-4 md:hidden">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted"><ICoins className="h-4 w-4" /> Encaissé (validé)</div>
            <CashValue n={counts.cash} dark />
          </div>

          {/* Impression */}
          <div className="relative mt-5 overflow-hidden rounded-3xl bg-night p-5 text-white sm:p-6">
            <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-sun opacity-25 blur-[70px]" />
            <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-brand opacity-50 blur-[70px]" />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sun text-ink shadow-lg shadow-sun/30"><IPrinter className="h-7 w-7" /></div>
                <div>
                  <div className="text-lg font-extrabold">
                    {toPrint.length} photo{toPrint.length > 1 ? "s" : ""} prête{toPrint.length > 1 ? "s" : ""} à imprimer{cls ? ` · ${cls}` : ""}
                  </div>
                  <div className="text-sm text-white/55">
                    {toPrint.length ? `${photosToPrint} photos au total · ${sheets} feuille${sheets > 1 ? "s" : ""} A4 · triées par nom` : "Valide des demandes pour préparer l'impression"}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-white/75">
                  <span className="switch scale-75" data-on={markPrinted} />
                  <input type="checkbox" className="sr-only" checked={markPrinted} onChange={(e) => setMarkPrinted(e.target.checked)} />
                  Marquer imprimées
                </label>
                <button className="btn btn-sun px-5" disabled={pdfBusy || !toPrint.length} onClick={() => downloadPdf(toPrint.map((r) => r.id))}>
                  {pdfBusy ? <><span className="spinner !border-ink/30 !border-t-ink" /> Création…</> : <>Télécharger le PDF</>}
                </button>
              </div>
            </div>
          </div>

          {/* Filtres */}
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 ring-1 ring-line">
              {(["pending", "approved", "printed", "rejected", "all"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${filter === f ? "bg-ink text-white shadow" : "text-muted hover:bg-paper"}`}>
                  {f === "all" ? "Toutes" : ST[f].label}
                  <span className={`rounded-full px-1.5 text-[11px] ${filter === f ? "bg-white/20" : "bg-paper"}`}>{counts[f]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-1 gap-2 lg:justify-end">
              {classes.length ? (
                <select value={cls} onChange={(e) => setCls(e.target.value)} className="field max-w-[180px] py-2.5 text-sm">
                  <option value="">Toutes les classes</option>
                  {classes.map((c) => <option key={c}>{c}</option>)}
                </select>
              ) : null}
              <div className="relative w-full max-w-sm">
                <ISearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, code, transaction…" className="field py-2.5 pl-10 pr-10 text-sm" />
                <kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-white px-1.5 text-[11px] text-muted sm:block">/</kbd>
              </div>
            </div>
          </div>

          {/* Sélection */}
          {sel.size ? (
            <div className="animate-pop sticky top-16 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-ink p-2.5 pl-4 text-sm text-white shadow-2xl md:top-3">
              <b className="mr-2">{sel.size} sélectionnée{sel.size > 1 ? "s" : ""}</b>
              <button className="btn bg-brand px-3 py-1.5 text-sm" onClick={() => bulk("approved")}><ICheck className="h-4 w-4" /> Valider</button>
              <button className="btn btn-glass px-3 py-1.5 text-sm" disabled={!selApproved.length || pdfBusy} onClick={() => downloadPdf(selApproved.map((r) => r.id))}>
                <IPrinter className="h-4 w-4" /> PDF ({selApproved.length})
              </button>
              <button className="btn btn-glass px-3 py-1.5 text-sm" onClick={() => bulk("pending")}>Remettre à vérifier</button>
              <button className="ml-auto grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10" onClick={() => setSel(new Set())} aria-label="Annuler"><IX className="h-4 w-4" /></button>
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-between text-sm text-muted">
            <span>{list.length} demande{list.length > 1 ? "s" : ""}</span>
            {list.length ? (
              <button className="font-semibold text-brand hover:underline" onClick={() => setSel(sel.size === list.length ? new Set() : new Set(list.map((r) => r.id)))}>
                {sel.size === list.length ? "Tout désélectionner" : "Tout sélectionner"}
              </button>
            ) : null}
          </div>

          {/* Grille */}
          {loading ? (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
                  <div className="skeleton aspect-[35/45]" />
                  <div className="space-y-2 p-3"><div className="skeleton h-3 w-3/4 rounded" /><div className="skeleton h-2.5 w-1/2 rounded" /></div>
                </div>
              ))}
            </div>
          ) : !list.length ? (
            <div className="animate-fade mt-3 flex flex-col items-center rounded-3xl border-2 border-dashed border-line py-20 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-muted shadow-sm ring-1 ring-line"><IInbox className="h-8 w-8" /></div>
              <p className="mt-4 font-bold">Rien ici pour l&apos;instant</p>
              <p className="mt-1 text-sm text-muted">{filter === "pending" ? "Toutes les demandes sont traitées. Bravo !" : "Aucune demande ne correspond."}</p>
            </div>
          ) : (
            <div key={filter + cls} className="stagger mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {list.map((r) => (
                <div key={r.id} className={`group relative overflow-hidden rounded-2xl bg-white ring-1 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/10 ${sel.has(r.id) ? "ring-2 ring-brand" : "ring-line"}`}>
                  <button className="relative block w-full overflow-hidden" onClick={() => setOpen(r)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/admin/file/${r.photo_id}`} alt="" loading="lazy" className="aspect-[35/45] w-full bg-line object-cover transition duration-500 group-hover:scale-105" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
                    <span className={`absolute left-2 top-2 flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold shadow-sm ${ST[r.status].cls}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${ST[r.status].dot}`} />{ST[r.status].label}
                    </span>
                    <span className="absolute right-2 top-2 flex flex-col items-end gap-1">
                      {!r.face_detected ? <span className="rounded-full bg-sun px-2 py-0.5 text-[10px] font-bold shadow-sm">Visage ?</span> : null}
                      {doubles.has(r.id) ? <span className="rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">Doublon ?</span> : null}
                    </span>
                    <span className="absolute bottom-2 right-2 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur">×{r.copies || 1}</span>
                    <span className="absolute bottom-2 left-1/2 -translate-x-1/2 translate-y-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold opacity-0 shadow transition group-hover:translate-y-0 group-hover:opacity-100">Ouvrir</span>
                  </button>
                  {r.status === "pending" ? (
                    <button onClick={() => setStatus(r, "approved")} title="Valider"
                      className="absolute right-2 top-[calc(100%-5.5rem)] grid h-9 w-9 translate-y-2 place-items-center rounded-full bg-brand text-white opacity-0 shadow-lg transition hover:scale-110 group-hover:translate-y-0 group-hover:opacity-100">
                      <ICheck className="h-5 w-5" />
                    </button>
                  ) : null}
                  <div className="flex items-start gap-2 p-3">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#0e6b5c]" checked={sel.has(r.id)} aria-label="Sélectionner"
                      onChange={() => setSel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />
                    <div className="min-w-0 text-sm">
                      <div className="truncate font-bold">{r.last_name} {r.first_name}</div>
                      {r.class_name ? <div className="truncate text-xs text-muted">{r.class_name}</div> : null}
                      <div className="text-[11px] text-muted">{ago(r.created_at)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-8 hidden text-center text-xs text-muted sm:block">
            Raccourcis : <kbd className="rounded border border-line bg-white px-1">/</kbd> rechercher · dans une fiche <kbd className="rounded border border-line bg-white px-1">V</kbd> valider · <kbd className="rounded border border-line bg-white px-1">←</kbd> <kbd className="rounded border border-line bg-white px-1">→</kbd> naviguer · <kbd className="rounded border border-line bg-white px-1">Échap</kbd> fermer
          </p>
        </main>
      )}

      {open ? (
        <Detail
          r={rows.find((x) => x.id === open.id) || open}
          double={doubles.has(open.id)}
          pos={list.findIndex((x) => x.id === open.id)}
          total={list.length}
          onClose={() => setOpen(null)}
          onStatus={setStatus}
          onDelete={remove}
          onPrev={() => { const i = list.findIndex((x) => x.id === open.id); if (list[i - 1]) setOpen(list[i - 1]); }}
          onNext={() => {
            const i = list.findIndex((x) => x.id === open.id);
            if (list[i + 1]) setOpen(list[i + 1]);
            else setOpen(null);
          }}
        />
      ) : null}

      {toast ? (
        <div key={toast.k} className="animate-toast fixed bottom-6 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-2xl bg-ink px-5 py-3 text-sm font-semibold text-white shadow-2xl">
          {toast.m}
        </div>
      ) : null}
    </div>
  );
}

function NavBtn({ active, onClick, icon, label, badge }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; badge?: number }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-white/10 text-white shadow-inner" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
      {icon} {label}
      {badge ? <span className="ml-auto rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold text-ink">{badge}</span> : null}
    </button>
  );
}

function CashValue({ n, dark }: { n: number; dark?: boolean }) {
  const v = useCount(n);
  return <div className={`mt-1 text-2xl font-extrabold tabular-nums ${dark ? "text-ink" : "text-white"}`}>{fcfa(v)}</div>;
}

function Kpi({ label, n, total, icon, tone, active, onClick }: {
  label: string; n: number; total: number; icon: React.ReactNode; tone: "sun" | "brand" | "ink" | "danger"; active: boolean; onClick: () => void;
}) {
  const v = useCount(n);
  const t = {
    sun: ["bg-sun-50 text-[#8a5a0b]", "bg-sun"],
    brand: ["bg-brand-50 text-brand", "bg-brand"],
    ink: ["bg-[#eceae3] text-ink", "bg-ink"],
    danger: ["bg-[#fbe9e5] text-danger", "bg-danger"],
  }[tone];
  return (
    <button onClick={onClick} className={`group rounded-2xl bg-white p-4 text-left ring-1 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/5 ${active ? "ring-2 ring-ink" : "ring-line"}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted">{label}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-xl transition group-hover:scale-110 ${t[0]}`}>{icon}</span>
      </div>
      <div className="mt-2 text-3xl font-extrabold tabular-nums">{v}</div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper">
        <div className={`h-full rounded-full transition-all duration-700 ${t[1]}`} style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
      </div>
    </button>
  );
}

function Detail({
  r, double, pos, total, onClose, onStatus, onDelete, onNext, onPrev,
}: {
  r: Row; double: boolean; pos: number; total: number; onClose: () => void; onStatus: (r: Row, s: Status, reason?: string) => Promise<void>;
  onDelete: (r: Row) => void; onNext: () => void; onPrev: () => void;
}) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => { setRejecting(false); setReason(""); setZoom(false); }, [r.id]);
  return (
    <div className="animate-fade fixed inset-0 z-40 flex items-end justify-end bg-night/60 backdrop-blur-sm md:items-stretch" onClick={onClose}>
      <div className="animate-drawer flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:max-h-none md:w-[680px] md:rounded-none md:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-lg font-extrabold">{r.last_name} {r.first_name}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${ST[r.status].cls}`}>{ST[r.status].label}</span>
            </div>
            <div className="text-xs text-muted">{r.class_name ? `${r.class_name} · ` : ""}<span className="font-mono">{r.ref}</span> · {pos + 1}/{total}</div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onPrev} disabled={pos <= 0} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-paper disabled:opacity-30" aria-label="Précédente"><IArrowLeft className="h-4 w-4" /></button>
            <button onClick={onNext} disabled={pos >= total - 1} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-paper disabled:opacity-30" aria-label="Suivante"><IArrowRight className="h-4 w-4" /></button>
            <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-paper" aria-label="Fermer"><IX className="h-5 w-5" /></button>
          </div>
        </div>

        <div key={r.id} className="animate-fade flex-1 overflow-auto p-5">
          <div className="grid grid-cols-2 gap-4">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/admin/file/${r.photo_id}`} alt="Photo" className="aspect-[35/45] w-full rounded-2xl object-cover shadow-lg ring-1 ring-line" />
              <figcaption className="mt-2 text-center text-xs font-semibold text-muted">
                Photo 3,5 × 4,5 {!r.face_detected ? <span className="ml-1 rounded-full bg-sun px-1.5 text-ink">visage non détecté</span> : null}
              </figcaption>
            </figure>
            {r.receipt_id ? <figure>
              <button onClick={() => setZoom(true)} className="block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/admin/file/${r.receipt_id}`} alt="Capture Wave" className="aspect-[35/45] w-full rounded-2xl bg-paper object-contain shadow-lg ring-1 ring-line transition hover:ring-brand" />
              </button>
              <figcaption className="mt-2 text-center text-xs font-semibold text-muted">Reçu Wave · toucher pour agrandir</figcaption>
            </figure> : (
              <div className="flex aspect-[35/45] flex-col items-center justify-center gap-3 rounded-2xl bg-paper p-4 text-center ring-1 ring-line">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-brand shadow-sm"><ICoins className="h-7 w-7" /></span>
                <b>Payé en espèces</b>
                <span className="text-xs text-muted">Pas de reçu : vérifie son nom dans ta liste.</span>
              </div>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line text-sm ring-1 ring-line">
            <Info k="Montant attendu" v={<span className="text-base font-black text-brand">{fcfa(r.amount_fcfa)}</span>} />
            <Info k="Formule" v={`${r.copies || 1} photo${(r.copies || 1) > 1 ? "s" : ""}`} />
            {r.wave_txn ? <Info k="Transaction Wave" v={<span className="break-all font-mono">{r.wave_txn}</span>} /> : <Info k="Paiement" v="Espèces" />}
            <Info k="Téléphone" v={<a className="inline-flex items-center gap-1 text-brand hover:underline" href={`tel:${r.phone}`}><IPhone className="h-3.5 w-3.5" />{r.phone}</a>} />
            <Info k="Envoyée" v={when(r.created_at)} />
            <Info k="Code" v={<span className="font-mono">{r.ref}</span>} />
            {r.reject_reason ? <div className="col-span-2 bg-[#fff8f6] p-3"><dt className="text-xs text-muted">Motif du refus</dt><dd className="font-semibold text-danger">{r.reject_reason}</dd></div> : null}
          </dl>
          <p className="mt-3 rounded-xl bg-sun-50 p-3 text-xs text-[#8a5a0b]">
            {r.wave_txn
              ? "Vérifie dans ton appli Wave Business que ce montant et cet identifiant apparaissent bien."
              : "Avant de valider, vérifie que cet élève a bien payé en espèces."}
          </p>
          {double ? (
            <p className="mt-2 rounded-xl bg-[#fbe9e5] p-3 text-xs font-semibold text-danger">
              Doublon possible : une autre demande a le même nom ou le même téléphone.
            </p>
          ) : null}
          <button className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline" onClick={() => onDelete(r)}>
            <ITrash className="h-3.5 w-3.5" /> Supprimer définitivement
          </button>
        </div>

        <div className="border-t border-line bg-white p-4">
          {rejecting ? (
            <div className="animate-fade space-y-2">
              <input className="field" placeholder="Motif (ex. paiement introuvable, photo floue)" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
              <div className="flex gap-2">
                <button className="btn flex-1 bg-danger text-white" onClick={async () => { await onStatus(r, "rejected", reason); onNext(); }}>Confirmer le refus</button>
                <button className="btn btn-ghost" onClick={() => setRejecting(false)}>Annuler</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {r.status !== "approved" ? (
                <button className="btn btn-primary flex-[2] py-3.5" onClick={async () => { await onStatus(r, "approved"); onNext(); }}>
                  <ICheck className="h-5 w-5" /> {r.wave_txn ? "Valider le paiement" : "Valider"} <kbd className="rounded-md bg-white/20 px-1.5 text-[11px]">V</kbd>
                </button>
              ) : null}
              {r.status !== "rejected" ? <button className="btn btn-ghost flex-1 text-danger" onClick={() => setRejecting(true)}>Refuser</button> : null}
              {r.status !== "pending" ? <button className="btn btn-ghost flex-1" onClick={() => onStatus(r, "pending")}>Remettre à vérifier</button> : null}
            </div>
          )}
        </div>
      </div>

      {zoom && r.receipt_id ? (
        <div className="animate-fade fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" onClick={(e) => { e.stopPropagation(); setZoom(false); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/admin/file/${r.receipt_id}`} alt="Reçu Wave" className="animate-pop max-h-full max-w-full rounded-2xl object-contain" />
        </div>
      ) : null}
    </div>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="bg-white p-3">
      <dt className="text-xs text-muted">{k}</dt>
      <dd className="mt-0.5 font-semibold">{v}</dd>
    </div>
  );
}

function SettingsPanel({ flash }: { flash: (m: string) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/admin/settings").then((r) => r.json()).then((d) => {
      setS(d.settings);
      setSaved(JSON.stringify(d.settings));
    });
  }, []);
  if (!s)
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-3xl" />)}
      </main>
    );
  const dirty = JSON.stringify(s) !== saved;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  async function save() {
    setBusy(true);
    const body = { ...s!, classes: [] };
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return flash(d.error || "Erreur");
    setS(d.settings);
    setSaved(JSON.stringify(d.settings));
    flash("✓ Réglages enregistrés");
  }
  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-6 sm:px-6">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Réglages</h1>
      <p className="mt-1 text-sm text-muted">Les changements s&apos;appliquent immédiatement sur le site.</p>

      <div className="stagger mt-6 space-y-4">
        <button type="button" onClick={() => set("accepting", !s.accepting)}
          className={`flex w-full items-center justify-between gap-4 rounded-3xl p-5 text-left ring-1 transition ${s.accepting ? "bg-brand-50 ring-brand/30" : "bg-white ring-line"}`}>
          <div>
            <div className="flex items-center gap-2 font-bold">
              <span className={`h-2.5 w-2.5 rounded-full ${s.accepting ? "pulse-dot bg-emerald-500" : "bg-muted"}`} />
              {s.accepting ? "Commandes ouvertes" : "Commandes fermées"}
            </div>
            <div className="mt-0.5 text-sm text-muted">{s.accepting ? "Les élèves peuvent envoyer leur photo." : "Le formulaire est masqué aux élèves."}</div>
          </div>
          <span className="switch" data-on={s.accepting} />
        </button>

        <Section title="Établissement">
          <F label="Nom de l'établissement"><input className="field" value={s.school_name} onChange={(e) => set("school_name", e.target.value)} /></F>
        </Section>

        <Section title="Formules et tarifs">
          <p className="-mt-2 text-sm text-muted">L&apos;élève choisit sa formule ; le PDF imprime automatiquement le bon nombre de photos.</p>
          <div className="space-y-3">
            {s.offers.map((o, i) => (
              <div key={i} className="flex items-end gap-3 rounded-2xl bg-paper/70 p-3">
                <F label="Photos">
                  <div className="flex items-center gap-1.5">
                    <button type="button" className="btn btn-ghost h-11 w-11 p-0 text-lg" onClick={() => set("offers", s.offers.map((x, j) => (j === i ? { ...x, copies: Math.max(1, x.copies - 1) } : x)))}>−</button>
                    <span className="w-8 text-center text-lg font-black tabular-nums">{o.copies}</span>
                    <button type="button" className="btn btn-ghost h-11 w-11 p-0 text-lg" onClick={() => set("offers", s.offers.map((x, j) => (j === i ? { ...x, copies: Math.min(30, x.copies + 1) } : x)))}>+</button>
                  </div>
                </F>
                <div className="flex-1">
                  <F label="Prix">
                    <div className="relative">
                      <input className="field pr-16 text-lg font-bold" type="number" min={0} value={o.price}
                        onChange={(e) => set("offers", s.offers.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">FCFA</span>
                    </div>
                  </F>
                </div>
                {s.offers.length > 1 ? (
                  <button type="button" aria-label="Retirer cette formule" className="grid h-[52px] w-11 place-items-center rounded-xl text-muted hover:bg-white hover:text-danger"
                    onClick={() => set("offers", s.offers.filter((_, j) => j !== i))}><ITrash className="h-4 w-4" /></button>
                ) : null}
              </div>
            ))}
          </div>
          {s.offers.length < 4 ? (
            <button type="button" className="btn btn-ghost w-full border-dashed text-sm"
              onClick={() => set("offers", [...s.offers, { copies: Math.min(30, Math.max(0, ...s.offers.map((o) => o.copies)) + 2), price: 0 }])}>
              + Ajouter une formule
            </button>
          ) : null}
        </Section>

        <Section title="Paiement">
          <div role="radiogroup" aria-label="Paiement" className="grid gap-3 sm:grid-cols-2">
            {([
              [false, "Déjà payé en espèces", "L'élève met ses infos et sa photo, puis envoie."],
              [true, "Paiement Wave en ligne", "L'élève paie sur Wave et joint son reçu."],
            ] as const).map(([v, t, d]) => {
              const on = s.online_payment === v;
              return (
                <button key={t} type="button" role="radio" aria-checked={on} onClick={() => set("online_payment", v)}
                  className={`flex items-start gap-3 rounded-2xl p-4 text-left ring-1 transition ${on ? "bg-brand-50 ring-2 ring-brand" : "bg-white ring-line hover:ring-brand"}`}>
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? "bg-brand text-white" : "ring-1 ring-line"}`}>{on ? <ICheck className="h-3.5 w-3.5" /> : null}</span>
                  <span><b className="block">{t}</b><span className="text-sm text-muted">{d}</span></span>
                </button>
              );
            })}
          </div>
          {s.online_payment ? (<>
          <F label="Lien de paiement Wave Business"><input className="field font-mono text-sm" value={s.wave_link} placeholder="https://pay.wave.com/m/..." onChange={(e) => set("wave_link", e.target.value)} /></F>
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Nom affiché du compte"><input className="field" value={s.wave_name} onChange={(e) => set("wave_name", e.target.value)} /></F>
            <F label="Numéro Wave (facultatif)"><input className="field font-mono" value={s.wave_number} placeholder="77 000 00 00" onChange={(e) => set("wave_number", e.target.value)} /></F>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#1dc8ff] to-[#0b8fd1] p-4 text-[#04263a]">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">Aperçu côté élève</div>
              <div className="text-xl font-black">{s.offers.map((o) => `${o.copies} ph. · ${new Intl.NumberFormat("fr-FR").format(o.price || 0)} F`).join("  |  ")}</div>
            </div>
            <span className="rounded-xl bg-white px-3 py-2 text-sm font-bold shadow">Payer avec Wave</span>
          </div>
          </>) : null}
        </Section>

        <Section title="Message aux élèves">
          <textarea className="field min-h-[90px]" value={s.message} maxLength={500} onChange={(e) => set("message", e.target.value)} placeholder="Ex. Distribution des photos jeudi à 10 h au secrétariat." />
        </Section>

        <div className="flex items-center justify-between gap-3 rounded-3xl bg-white p-5 ring-1 ring-line">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-muted">Lien à partager aux élèves</div>
            <div className="truncate font-mono text-sm font-bold">{origin}</div>
          </div>
          <button type="button" className="btn btn-ghost shrink-0 px-3 py-2 text-sm" onClick={() => { navigator.clipboard?.writeText(origin); flash("✓ Lien copié"); }}>Copier</button>
        </div>
      </div>

      {dirty ? (
        <div className="animate-toast fixed bottom-5 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-ink p-3 pl-5 text-white shadow-2xl md:ml-32">
          <span className="text-sm font-semibold">Modifications non enregistrées</span>
          <div className="flex gap-2">
            <button className="btn btn-glass px-3 py-2 text-sm" onClick={() => setS(JSON.parse(saved))}>Annuler</button>
            <button className="btn btn-sun px-4 py-2 text-sm" disabled={busy} onClick={save}>{busy ? "…" : "Enregistrer"}</button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}
