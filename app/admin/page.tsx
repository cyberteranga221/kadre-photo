"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import Detail from "@/components/admin/Detail";
import Schools from "@/components/admin/Schools";
import SettingsPanel from "@/components/admin/SettingsPanel";
import { ST, api, origin, plural, when, type Payment, type Row, type School, type Status } from "@/components/admin/shared";
import { ICheck, IExternal, IGrid, ILogout, IPrinter, ISchool, ISearch, ISettings, IX } from "@/components/Icons";

type Tab = "list" | "schools" | "settings";
const FILTERS = ["pending", "approved", "printed", "delivered", "rejected", "all"] as const;
const URGENT = "express"; // valeur du filtre d'écoles pour les photos urgentes
const PER_SHEET = 30; // photos par feuille A4 (voir lib/pdf.ts)

export default function Admin() {
  const [tab, setTab] = useState<Tab>("list");
  const [rows, setRows] = useState<Row[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Status | "all">("pending");
  const [school, setSchool] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Row | null>(null);
  const [toast, setToast] = useState<{ m: string; k: number } | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [markPrinted, setMarkPrinted] = useState(true);
  const known = useRef<Set<string> | null>(null);

  const flash = useCallback((m: string) => {
    const k = Date.now();
    setToast({ m, k });
    setTimeout(() => setToast((t) => (t?.k === k ? null : t)), 3200);
  }, []);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      api<{ rows: Row[] }>("/api/admin/submissions"),
      api<{ schools: School[]; payments: Payment[] }>("/api/admin/schools"),
    ]);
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
  const scoped = useMemo(() => rows.filter((r) => !school || (school === URGENT ? r.kind === "express" : r.school_id === school)), [rows, school]);
  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, printed: 0, delivered: 0, rejected: 0, all: scoped.length };
    for (const r of scoped) c[r.status]++;
    return c;
  }, [scoped]);
  const pendingAll = rows.filter((r) => r.status === "pending").length;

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

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const found = scoped.filter(
      (r) => (filter === "all" || r.status === filter) &&
        (!s || `${r.first_name} ${r.last_name} ${r.first_name} ${r.ref} ${r.wave_txn || ""} ${r.phone}`.toLowerCase().includes(s)),
    );
    // Les photos urgentes passent devant.
    return [...found.filter((r) => r.kind === "express"), ...found.filter((r) => r.kind !== "express")];
  }, [scoped, filter, q]);

  async function setStatus(r: Row, status: Status, reason?: string) {
    const { error } = await api(`/api/admin/submissions/${r.id}`, "PATCH", { status, reason });
    if (error) return flash(error);
    setRows((x) => x.map((y) => (y.id === r.id ? { ...y, status, reject_reason: reason || null } : y)));
    flash(status === "approved" ? "Photo validée" : status === "rejected" ? "Demande refusée" : status === "delivered" ? "Commande terminée" : "Remise à vérifier");
  }

  async function bulk(status: Status) {
    const ids = [...sel];
    const { error } = await api("/api/admin/bulk", "POST", { ids, status });
    if (error) return flash(error);
    setRows((x) => x.map((y) => (sel.has(y.id) ? { ...y, status } : y)));
    setSel(new Set());
    flash(ids.length > 1 ? `${ids.length} demandes mises à jour` : "Demande mise à jour");
  }

  async function remove(r: Row) {
    if (!confirm(`Supprimer définitivement la demande de ${r.first_name} ${r.last_name} et sa photo ?`)) return;
    const { error } = await api(`/api/admin/submissions/${r.id}`, "DELETE");
    if (error) return flash(error);
    setRows((x) => x.filter((y) => y.id !== r.id));
    setOpen(null);
    flash("Demande supprimée");
  }

  async function downloadPdf(ids: string[]) {
    setPdfBusy(true);
    try {
      const res = await fetch("/api/admin/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, markPrinted }),
      });
      if (!res.ok) return flash((await res.json().catch(() => ({}))).error || "Le PDF n'a pas pu être créé.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || "photos.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (markPrinted) await load();
      setSel(new Set());
      flash("PDF prêt. Imprime-le en taille réelle (100 %).");
    } catch {
      flash("Connexion impossible. Réessaie.");
    } finally {
      setPdfBusy(false);
    }
  }

  const toPrint = scoped.filter((r) => r.status === "approved");
  const photos = toPrint.reduce((n, r) => n + r.copies, 0);
  // Avec plusieurs écoles, le PDF ajoute une case de séparation par école.
  const groups = new Set(toPrint.map((r) => r.school_id)).size;
  const sheets = Math.ceil((photos + (groups > 1 ? groups : 0)) / PER_SHEET);
  const printable = rows.filter((r) => sel.has(r.id) && (r.status === "approved" || r.status === "printed"));

  const pos = open ? list.findIndex((r) => r.id === open.id) : -1;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(null);
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowRight" && list[pos + 1]) setOpen(list[pos + 1]);
      if (e.key === "ArrowLeft" && list[pos - 1]) setOpen(list[pos - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, list, pos]);

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    location.href = "/admin/login";
  };

  const NAV: { id: Tab; t: string; I: typeof IGrid }[] = [
    { id: "list", t: "Demandes", I: IGrid },
    { id: "schools", t: "Écoles", I: ISchool },
    { id: "settings", t: "Réglages", I: ISettings },
  ];

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <span className="py-3"><Logo /></span>
          <nav className="order-last -mx-1 flex w-full sm:order-none sm:mx-0 sm:w-auto">
            {NAV.map(({ id, t, I }) => (
              <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
                className={`flex min-h-12 flex-1 items-center justify-center gap-2 border-b-3 px-3 text-sm font-semibold sm:min-h-16 ${tab === id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>
                <I className="h-5 w-5 max-sm:hidden" /> {t}
                {id === "list" && pendingAll ? <span className="rounded bg-brand px-1.5 text-xs font-bold text-white">{pendingAll}</span> : null}
              </button>
            ))}
          </nav>
          <span className="ml-auto flex">
            <a href="/" target="_blank" rel="noreferrer" aria-label="Voir le site" title="Voir le site" className="grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-paper hover:text-ink"><IExternal /></a>
            <button onClick={logout} aria-label="Se déconnecter" title="Se déconnecter" className="grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-paper hover:text-ink"><ILogout /></button>
          </span>
        </div>
      </header>

      {tab === "settings" ? <SettingsPanel flash={flash} /> : null}
      {tab === "schools" ? (
        <Schools schools={schools} payments={payments} reload={load} flash={flash}
          onSee={(id) => { setSchool(id); setFilter("all"); setQ(""); setTab("list"); }} />
      ) : null}
      {tab === "list" ? (
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-extrabold tracking-tight">Demandes</h1>
            <select aria-label="Provenance" value={school} onChange={(e) => { setSchool(e.target.value); setSel(new Set()); }} className="field w-full font-semibold sm:w-72">
              <option value="">Toutes les demandes</option>
              {rows.some((r) => r.kind === "express") ? <option value={URGENT}>Photos urgentes</option> : null}
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <section className="box mt-5 flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <IPrinter className="h-8 w-8 shrink-0 text-brand" />
              <div>
                <h2 className="text-lg font-extrabold">{toPrint.length ? `${plural(toPrint.length, "demande")} à imprimer` : "Rien à imprimer pour l'instant"}</h2>
                <p className="text-muted">{toPrint.length ? `${plural(photos, "photo")} sur ${plural(sheets, "feuille")} A4, triées par nom` : "Valide des demandes pour préparer la prochaine feuille."}</p>
              </div>
            </div>
            {toPrint.length ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input type="checkbox" className="h-5 w-5 accent-brand" checked={markPrinted} onChange={(e) => setMarkPrinted(e.target.checked)} />
                  Les marquer comme imprimées
                </label>
                <button className="btn btn-primary" disabled={pdfBusy} onClick={() => downloadPdf(toPrint.map((r) => r.id))}>
                  {pdfBusy ? <><span className="spinner" /> Création du PDF</> : "Télécharger le PDF"}
                </button>
              </div>
            ) : null}
          </section>

          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:px-0">
              {FILTERS.filter((f) => f !== "delivered" || rows.some((r) => r.kind === "express")).map((f) => (
                <button key={f} onClick={() => { setFilter(f); setSel(new Set()); }} aria-pressed={filter === f}
                  className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold ${filter === f ? "bg-ink text-white" : "text-muted hover:bg-white hover:text-ink"}`}>
                  {f === "all" ? "Toutes" : ST[f].label} <span className="tabular-nums opacity-75">{counts[f]}</span>
                </button>
              ))}
            </div>
            <div className="relative lg:w-80">
              <ISearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input type="search" aria-label="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, téléphone ou code" className="field pl-10" />
            </div>
          </div>

          {sel.size ? (
            <div className="sticky top-28 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-ink p-2.5 pl-4 text-white sm:top-20">
              <b className="mr-2 text-sm">{sel.size} sélectionnée{sel.size > 1 ? "s" : ""}</b>
              <button className="btn btn-sm bg-white text-ink" onClick={() => bulk("approved")}><ICheck className="h-4 w-4" /> Valider</button>
              <button className="btn btn-sm bg-white text-ink" disabled={!printable.length || pdfBusy} onClick={() => downloadPdf(printable.map((r) => r.id))}>PDF ({printable.length})</button>
              <button className="btn btn-sm border-white/40 hover:bg-white/10" onClick={() => bulk("pending")}>Remettre à vérifier</button>
              <button className="ml-auto grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10" onClick={() => setSel(new Set())} aria-label="Annuler la sélection"><IX /></button>
            </div>
          ) : null}

          {list.length ? (
            <div className="mt-3 flex min-h-11 items-center justify-between text-sm text-muted">
              <span>{plural(list.length, "demande")}</span>
              <button className="py-2 font-semibold text-brand hover:underline" onClick={() => setSel(sel.size === list.length ? new Set() : new Set(list.map((r) => r.id)))}>
                {sel.size === list.length ? "Tout désélectionner" : "Tout sélectionner"}
              </button>
            </div>
          ) : null}

          {loading ? (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton aspect-[35/45] rounded-lg" />)}
            </div>
          ) : !list.length ? (
            <div className="mt-4 rounded-lg border border-line bg-white px-5 py-14 text-center">
              <p className="text-lg font-bold">{q ? "Aucun résultat" : filter === "pending" ? "Toutes les demandes sont traitées" : "Aucune demande ici"}</p>
              <p className="mt-1 text-muted">{q ? "Essaie un autre nom, téléphone ou code." : "Les nouvelles demandes apparaissent ici automatiquement."}</p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
              {list.map((r) => (
                <li key={r.id} className={`overflow-hidden rounded-lg border bg-white ${sel.has(r.id) ? "border-brand ring-2 ring-brand" : "border-line"}`}>
                  <button className="relative block w-full" onClick={() => setOpen(r)} aria-label={`Ouvrir la demande de ${r.first_name} ${r.last_name}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/admin/file/${r.photo_id}`} alt="" loading="lazy" className="aspect-[35/45] w-full bg-paper object-cover" />
                    <span className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1 text-xs font-bold">
                      {r.kind === "express" ? <span className="rounded bg-brand px-2 py-0.5 text-white">Urgent</span> : null}
                      {filter === "all" ? <span className={`rounded px-2 py-0.5 ${ST[r.status].cls}`}>{ST[r.status].label}</span> : null}
                      {doubles.has(r.id) ? <span className="rounded bg-danger px-2 py-0.5 text-white">Doublon ?</span> : null}
                      {!r.face_detected ? <span className="rounded bg-warn-50 px-2 py-0.5 text-warn">Visage ?</span> : null}
                    </span>
                  </button>
                  <label className="flex cursor-pointer items-start gap-2.5 p-3">
                    <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" checked={sel.has(r.id)} aria-label={`Sélectionner ${r.first_name} ${r.last_name}`}
                      onChange={() => setSel((s) => { const n = new Set(s); if (!n.delete(r.id)) n.add(r.id); return n; })} />
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-bold">{r.last_name} {r.first_name}</span>
                      {!school || school === URGENT ? <span className="block truncate text-muted">{origin(r, byId.get(r.school_id || ""))}</span> : null}
                      <span className="block text-muted">{when(r.created_at)}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </main>
      ) : null}

      {open ? (
        <Detail
          r={rows.find((x) => x.id === open.id) || open}
          school={byId.get(open.school_id || "")}
          double={doubles.has(open.id)}
          pos={pos}
          total={list.length}
          onClose={() => setOpen(null)}
          onStatus={setStatus}
          onDelete={remove}
          onPrev={() => list[pos - 1] && setOpen(list[pos - 1])}
          onNext={() => setOpen(list[pos + 1] ?? null)}
        />
      ) : null}

      <div aria-live="polite">
        {toast ? (
          <div key={toast.k} className="animate-fade fixed bottom-6 left-1/2 z-50 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-ink px-5 py-3 text-center font-semibold text-white shadow-lg">{toast.m}</div>
        ) : null}
      </div>
    </div>
  );
}
