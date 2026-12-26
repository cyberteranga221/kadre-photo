"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IX } from "@/components/Icons";
import { ST, type Row, type Status } from "./shared";

export const EASE = [0.22, 1, 0.36, 1] as const;

export function useMedia(q: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [q]);
  return on;
}

/** Titre de page, avec ses actions à droite. */
export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight">{title}</h1>
        {sub ? <p className="mt-1 text-muted">{sub}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`box overflow-hidden ${className}`}>
      {title ? (
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line px-5">
          <h2 className="font-bold">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Empty({ I, title, children, action }: { I: React.FC<{ className?: string }>; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand"><I className="h-6 w-6" /></span>
      <p className="mt-4 text-lg font-bold">{title}</p>
      {children ? <p className="mx-auto mt-1 max-w-md text-muted">{children}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Badge({ status }: { status: Status }) {
  return <span className={`inline-block shrink-0 rounded-md px-2 py-0.5 text-xs font-bold ${ST[status].cls}`}>{ST[status].label}</span>;
}

/** Photo d'une demande, au format 35 × 45. Apparaît en fondu une fois chargée. */
export function Photo({ r, className = "", eager = false }: { r: Pick<Row, "photo_id">; className?: string; eager?: boolean }) {
  const [ready, setReady] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/api/admin/file/${r.photo_id}`} alt="" loading={eager ? "eager" : "lazy"} onLoad={() => setReady(true)}
      ref={(el) => { if (el?.complete && el.naturalWidth) setReady(true); }}
      className={`aspect-[35/45] bg-line object-cover transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-40"} ${className}`} />
  );
}

export function Switch({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <input type="checkbox" className="peer sr-only" checked={on} onChange={(e) => set(e.target.checked)} />
      <span className="switch peer-focus-visible:ring-3 peer-focus-visible:ring-brand/40" data-on={on} />
      <span className="font-semibold">{children}</span>
    </label>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

/** Garde le clavier dans la fenêtre ouverte, puis rend le focus à la fermeture. */
function useTrap(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      // Seule la fenêtre du dessus réagit.
      if ([...document.querySelectorAll("[data-layer]")].pop() !== el) return;
      if (e.key === "Escape") { e.preventDefault(); return close.current(); }
      if (e.key !== "Tab") return;
      const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent);
      const first = all[0], last = all[all.length - 1];
      if (!first) return;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); before?.focus?.({ preventScroll: true }); };
  }, []);
  return ref;
}

/** Panneau qui glisse de la droite (ordinateur) ou du bas (téléphone). */
export function Sheet({ open, onClose, title, children, width = 520 }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: number }) {
  return <AnimatePresence>{open ? <SheetBody {...{ onClose, title, children, width }} /> : null}</AnimatePresence>;
}

function SheetBody({ onClose, title, children, width }: { onClose: () => void; title: string; children: React.ReactNode; width: number }) {
  const [desk] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const ref = useTrap(onClose);
  const id = useId();
  const off = desk ? { x: "100%" } : { y: "100%" };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch">
      <motion.div className="absolute inset-0 bg-ink/50" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div ref={ref} data-layer tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}
        initial={off} animate={{ x: 0, y: 0 }} exit={off} transition={{ duration: 0.32, ease: EASE }}
        style={desk ? { width } : undefined}
        className="relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl outline-none md:max-h-none md:max-w-[92vw] md:rounded-none">
        <div className="flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-line pl-5 pr-2">
          <h2 id={id} className="truncate text-lg font-extrabold">{title}</h2>
          <button onClick={onClose} className="icon-btn" aria-label="Fermer"><IX /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      </motion.div>
    </div>
  );
}

export type Ask = { title: string; body: string; action: string };

export function Confirm({ ask, done }: { ask: Ask | null; done: (ok: boolean) => void }) {
  return <AnimatePresence>{ask ? <ConfirmBody ask={ask} done={done} /> : null}</AnimatePresence>;
}

function ConfirmBody({ ask, done }: { ask: Ask; done: (ok: boolean) => void }) {
  const ref = useTrap(() => done(false));
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <motion.div className="absolute inset-0 bg-ink/50" onClick={() => done(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
      <motion.div ref={ref} data-layer tabIndex={-1} role="alertdialog" aria-modal="true" aria-label={ask.title}
        initial={{ opacity: 0, scale: 0.95, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2, ease: EASE }}
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl outline-none">
        <h2 className="text-xl font-extrabold tracking-tight">{ask.title}</h2>
        <p className="mt-2 text-muted">{ask.body}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => done(false)}>Annuler</button>
          <button className="btn bg-danger text-white hover:brightness-90" onClick={() => done(true)}>{ask.action}</button>
        </div>
      </motion.div>
    </div>
  );
}
