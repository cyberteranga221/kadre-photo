"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IArrowLeft, IArrowRight, IPrinter } from "@/components/Icons";
import { PER_SHEET, arrange } from "@/lib/sheet";
import { useAdmin } from "./store";
import { Empty, PageHead, Panel, Photo } from "./ui";
import { plural, when } from "./shared";

export default function Printing() {
  const { rows, loading, group, print, printing } = useAdmin();
  const [off, setOff] = useState<Set<string>>(new Set()); // demandes décochées
  const [mark, setMark] = useState(true);
  const [page, setPage] = useState(0);

  const ready = useMemo(() => rows.filter((r) => r.status === "approved").map((r) => ({ ...r, school: group(r) })), [rows, group]);
  const groups = useMemo(() => {
    const m = new Map<string, typeof ready>();
    for (const r of ready) m.set(r.school, [...(m.get(r.school) || []), r]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"));
  }, [ready]);
  const chosen = useMemo(() => ready.filter((r) => !off.has(r.id)), [ready, off]);
  const tiles = useMemo(() => arrange(chosen), [chosen]);
  const sheets = Math.ceil(tiles.length / PER_SHEET);
  const photos = chosen.reduce((n, r) => n + Math.max(1, r.copies), 0);
  const at = Math.min(page, Math.max(0, sheets - 1));

  // Une impression = toutes les demandes marquées imprimées au même instant.
  const past = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const r of rows) if (r.printed_at && (r.status === "printed" || r.status === "delivered")) m.set(r.printed_at, [...(m.get(r.printed_at) || []), r]);
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);
  }, [rows]);
  useEffect(() => setPage(0), [chosen.length]);

  const flip = (ids: string[], on: boolean) => setOff((s) => { const n = new Set(s); for (const i of ids) if (on) n.delete(i); else n.add(i); return n; });

  return (
    <>
      <PageHead title="Impression" sub={chosen.length ? `${plural(photos, "photo")} sur ${plural(sheets, "feuille")} A4, triées par nom.` : "Les photos validées arrivent ici, prêtes à imprimer."} />
      {loading ? <div className="skeleton h-96 rounded-xl" /> : !ready.length ? (
        <div className="box"><Empty I={IPrinter} title="Rien à imprimer" action={<Link href="/admin/demandes" className="btn btn-primary">Voir les demandes</Link>}>Valide des demandes pour préparer la prochaine feuille.</Empty></div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_minmax(320px,420px)]">
          <div className="min-w-0 space-y-5">
            {groups.map(([name, list]) => {
              const on = list.filter((r) => !off.has(r.id)).length;
              return (
                <section key={name} className="box overflow-hidden">
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 border-b border-line px-5">
                    <input type="checkbox" className="h-5 w-5 accent-brand" checked={on === list.length} ref={(el) => { if (el) el.indeterminate = on > 0 && on < list.length; }} onChange={(e) => flip(list.map((r) => r.id), e.target.checked)} />
                    <span className="min-w-0 flex-1 truncate font-bold">{name || "Sans école"}</span>
                    <span className="text-sm text-muted tabular-nums">{on} sur {list.length}</span>
                  </label>
                  <ul className="grid gap-x-4 p-2 sm:grid-cols-2">
                    {list.map((r) => (
                      <li key={r.id}>
                        <label className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition hover:bg-paper ${off.has(r.id) ? "opacity-50" : ""}`}>
                          <input type="checkbox" className="h-5 w-5 accent-brand" checked={!off.has(r.id)} onChange={(e) => flip([r.id], e.target.checked)} />
                          <Photo r={r} className="w-8 rounded" />
                          <span className="min-w-0 flex-1 truncate font-semibold">{r.last_name} {r.first_name}</span>
                          <span className="text-sm text-muted tabular-nums">×{r.copies}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <aside className="box p-5 lg:sticky lg:top-9">
            <div className="flex min-h-11 items-center justify-between">
              <h2 className="font-bold">Aperçu de la feuille</h2>
              {sheets > 1 ? (
                <span className="flex items-center text-sm font-semibold tabular-nums">
                  <button className="icon-btn" disabled={!at} onClick={() => setPage(at - 1)} aria-label="Feuille précédente"><IArrowLeft /></button>
                  {at + 1} / {sheets}
                  <button className="icon-btn" disabled={at >= sheets - 1} onClick={() => setPage(at + 1)} aria-label="Feuille suivante"><IArrowRight /></button>
                </span>
              ) : null}
            </div>
            <div key={at} className="animate-fade mt-2 grid aspect-[210/297] grid-cols-5 grid-rows-6 gap-x-[1.4%] gap-y-[.7%] bg-white p-[5.500%_5.500%] shadow-[0_0_0_1px_var(--color-line),0_12px_30px_-12px_rgb(17_24_43/.25)]" aria-label={`Feuille ${at + 1}`} role="img">
              {tiles.slice(at * PER_SHEET, (at + 1) * PER_SHEET).map((t, i) => t.kind === "photo" ? <Photo key={i} r={t.row} eager className="h-full w-full" /> : (
                <span key={i} className="grid place-items-center overflow-hidden border border-ink/60 bg-paper p-0.5 text-center text-[0.5rem] font-bold leading-tight">{t.text}</span>
              ))}
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-3">
              <input type="checkbox" className="h-5 w-5 accent-brand" checked={mark} onChange={(e) => setMark(e.target.checked)} />
              Les marquer comme imprimées
            </label>
            <button className="btn btn-primary mt-4 min-h-12 w-full" disabled={printing || !chosen.length} onClick={() => print(chosen.map((r) => r.id), mark)}>
              {printing ? <><span className="spinner" /> Création du PDF</> : <><IPrinter /> Télécharger le PDF</>}
            </button>
            <p className="mt-3 text-sm text-muted">Imprime en taille réelle (100 %). Chaque photo porte un petit numéro en bas à droite. La liste à la fin du PDF dit à qui elle appartient.</p>
          </aside>
        </div>
      )}

      {past.length ? (
        <Panel title="Impressions précédentes" className="mt-6">
          <ul className="divide-y divide-line">
            {past.map(([t, list]) => (
              <li key={t} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0"><b className="block">{when(t)}</b><span className="block truncate text-sm text-muted">{plural(list.length, "demande")} : {[...new Set(list.map(group))].filter(Boolean).join(", ") || "sans école"}</span></span>
                <button className="btn btn-ghost btn-sm" disabled={printing || !list.some((r) => r.status === "printed")} onClick={() => print(list.filter((r) => r.status === "printed").map((r) => r.id), false)}>Télécharger à nouveau</button>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}
