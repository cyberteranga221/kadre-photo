"use client";

import { useMemo, useState } from "react";
import { plural, type Row } from "./shared";

const DAYS = 14;
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Une colonne par jour. Survol ou clavier : le détail du jour. */
export default function Activity({ rows, loading }: { rows: Row[]; loading: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const days = useMemo(() => {
    const by = new Map<string, number>();
    for (const r of rows) { const k = key(new Date(r.created_at)); by.set(k, (by.get(k) || 0) + 1); }
    return Array.from({ length: DAYS }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (DAYS - 1 - i));
      return { d, n: by.get(key(d)) || 0 };
    });
  }, [rows]);
  const max = Math.max(...days.map((x) => x.n));
  // Graduation ronde : 4, 10, 20, 40, 100…
  const top = [4, 10, 20, 40, 60, 100, 200, 400, 1000, 3000].find((x) => x >= max) ?? max;
  const total = days.reduce((a, x) => a + x.n, 0);
  const long = (d: Date) => d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  if (loading) return <div className="p-5"><div className="skeleton h-48 rounded" /></div>;
  return (
    <div className="p-5">
      <p className="mb-4 text-muted"><b className="text-ink">{plural(total, "demande")}</b> sur la période</p>
      <div className="relative flex h-44 pl-9" onPointerLeave={() => setAt(null)}>
        {[top, top / 2, 0].map((t) => (
          <div key={t} className="pointer-events-none absolute inset-x-0 flex items-center gap-2" style={{ bottom: `calc(${(t / top) * 100}% - .5rem)` }}>
            <span className="w-7 text-right text-xs leading-4 text-muted tabular-nums">{t}</span><span className="h-px flex-1 bg-line" />
          </div>
        ))}
        {days.map((x, i) => (
          <button key={i} type="button" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} aria-label={`${long(x.d)} : ${plural(x.n, "demande")}`}
            className="relative flex flex-1 items-end justify-center">
            <span className={`w-full max-w-6 origin-bottom rounded-t transition-[height,background-color] duration-500 ease-out ${at === i ? "bg-brand-700" : "bg-brand"}`}
              style={{ height: `${(x.n / top) * 100}%`, marginInline: 1 }} />
          </button>
        ))}
        {at !== null ? (
          <div role="presentation" className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-sm text-white shadow-lg transition-[left] duration-150"
            style={{ left: `clamp(5rem, calc(2.25rem + (100% - 2.25rem) * ${(at + 0.5) / DAYS}), calc(100% - 5.5rem))`, transform: "translateX(-50%)" }}>
            <b>{plural(days[at].n, "demande")}</b><span className="block text-white/75">{long(days[at].d)}</span>
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex pl-9 text-xs text-muted" aria-hidden="true">
        {days.map((x, i) => <span key={i} className={`flex-1 text-center tabular-nums ${i % 2 ? "" : "max-sm:invisible"}`}>{x.d.getDate()}</span>)}
      </div>
    </div>
  );
}
