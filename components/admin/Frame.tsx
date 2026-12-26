"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Logo, Mark } from "@/components/Logo";
import { IExternal, IGrid, IHome, ILogout, IMore, IPanel, IPrinter, ISchool, ISearch, ISettings, ITruck, IWallet } from "@/components/Icons";
import { useAdmin } from "./store";
import { Badge, EASE, Photo, Sheet } from "./ui";
import { origin } from "./shared";

type Item = { href: string; t: string; I: React.FC<{ className?: string }>; n?: number };

export default function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { rows } = useAdmin();
  const [slim, setSlim] = useState(false);
  const [more, setMore] = useState(false);
  const [find, setFind] = useState(false);
  useEffect(() => setSlim(localStorage.getItem("sp-slim") === "1"), []);
  useEffect(() => setMore(false), [path]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setFind((x) => !x); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const n = useMemo(() => ({
    pending: rows.filter((r) => r.status === "pending").length,
    print: rows.filter((r) => r.status === "approved").length,
    deliver: rows.filter((r) => r.kind === "express" && r.status === "printed").length,
  }), [rows]);

  const work: Item[] = [
    { href: "/admin", t: "Accueil", I: IHome },
    { href: "/admin/demandes", t: "Demandes", I: IGrid, n: n.pending },
    { href: "/admin/impression", t: "Impression", I: IPrinter, n: n.print },
    { href: "/admin/livraisons", t: "Livraisons", I: ITruck, n: n.deliver },
  ];
  const manage: Item[] = [
    { href: "/admin/ecoles", t: "Écoles", I: ISchool },
    { href: "/admin/paiements", t: "Paiements", I: IWallet },
    { href: "/admin/reglages", t: "Réglages", I: ISettings },
  ];
  const on = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    location.href = "/admin/login";
  };

  const row = (active: boolean) =>
    `relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-semibold transition-colors ${active ? "text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`;
  const link = ({ href, t, I, n }: Item) => (
    <li key={href}>
      <Link href={href} aria-current={on(href) ? "page" : undefined} title={slim ? t : undefined} className={row(on(href))}>
        {on(href) ? <motion.span layoutId="nav" className="absolute inset-0 rounded-lg bg-brand" transition={{ duration: 0.28, ease: EASE }} /> : null}
        <I className="relative h-5 w-5 shrink-0" />
        <span className={`relative flex-1 truncate ${slim ? "sr-only" : ""}`}>{t}</span>
        {n ? (
          <span className={slim ? "absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#ffc14d]" : `relative rounded-md px-1.5 text-xs font-bold leading-5 tabular-nums ${on(href) ? "bg-white text-brand" : "bg-white/15 text-white"}`}>
            {slim ? <span className="sr-only">{n}</span> : n}
          </span>
        ) : null}
      </Link>
    </li>
  );

  return (
    <div className="min-h-dvh bg-paper lg:flex">
      {/* Barre latérale (ordinateur) */}
      <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden bg-ink text-white transition-[width] duration-300 ease-out lg:flex ${slim ? "w-[72px]" : "w-64"}`}
        style={{ "--icon-bg": "transparent" } as React.CSSProperties}>
        <div className="flex h-18 shrink-0 items-center px-4">
          <Link href="/admin" aria-label="SunuPhoto, accueil" className="shrink-0">{slim ? <Mark className="h-9 w-10 fill-white" /> : <Logo invert />}</Link>
        </div>
        <div className="px-3">
          <button onClick={() => setFind(true)} title="Rechercher" className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-white/15 px-3 text-left text-white/65 transition-colors hover:border-white/35 hover:text-white">
            <ISearch className="h-5 w-5 shrink-0" />
            <span className={slim ? "sr-only" : "flex-1 truncate text-[0.9375rem]"}>Rechercher</span>
            {slim ? null : <kbd className="font-sans text-xs font-semibold text-white/50">Ctrl K</kbd>}
          </button>
        </div>
        <nav aria-label="Menu principal" className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-5">
          <ul className="space-y-1">{work.map(link)}</ul>
          <div className="mx-3 my-4 border-t border-white/12" />
          <ul className="space-y-1">{manage.map(link)}</ul>
        </nav>
        <div className="space-y-1 border-t border-white/12 p-3">
          <a href="/" target="_blank" rel="noreferrer" title="Voir le site" className={row(false)}><IExternal className="h-5 w-5 shrink-0" /><span className={slim ? "sr-only" : ""}>Voir le site</span></a>
          <button onClick={logout} title="Se déconnecter" className={row(false)}><ILogout className="h-5 w-5 shrink-0" /><span className={slim ? "sr-only" : ""}>Se déconnecter</span></button>
          <button onClick={() => { setSlim(!slim); localStorage.setItem("sp-slim", slim ? "0" : "1"); }} aria-expanded={!slim} title={slim ? "Agrandir le menu" : "Réduire le menu"} className={row(false)}>
            <IPanel className="h-5 w-5 shrink-0" /><span className={slim ? "sr-only" : "whitespace-nowrap"}>{slim ? "Agrandir le menu" : "Réduire le menu"}</span>
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        {/* En-tête (téléphone) */}
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between bg-ink pl-4 pr-2 text-white lg:hidden">
          <Link href="/admin" aria-label="SunuPhoto, accueil"><Logo invert /></Link>
          <button onClick={() => setFind(true)} aria-label="Rechercher" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-white/10"><ISearch /></button>
        </header>
        <main key={path} className="animate-page mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>

      {/* Barre du bas (téléphone) */}
      <nav aria-label="Menu principal, téléphone" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {work.map(({ href, t, I, n }) => (
          <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}
            className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold ${on(href) ? "text-brand" : "text-muted"}`}>
            {on(href) ? <motion.span layoutId="tab" className="absolute inset-x-4 top-0 h-[3px] rounded-b bg-brand" transition={{ duration: 0.28, ease: EASE }} /> : null}
            <span className="relative"><I className="h-6 w-6" />{n ? <span className="absolute -right-3 -top-1.5 min-w-5 rounded-full bg-brand px-1 text-center text-[0.6875rem] font-bold leading-5 text-white">{n}</span> : null}</span>
            {t}
          </Link>
        ))}
        <button onClick={() => setMore(true)} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold ${manage.some((m) => on(m.href)) ? "text-brand" : "text-muted"}`}>
          <IMore className="h-6 w-6" />Plus
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="Menu">
        <ul className="-mx-2">
          {manage.map(({ href, t, I }) => (
            <li key={href}><Link href={href} onClick={() => setMore(false)} className="flex min-h-14 items-center gap-4 rounded-lg px-3 font-semibold hover:bg-paper"><I className="h-6 w-6 text-brand" />{t}</Link></li>
          ))}
          <li className="mt-2 border-t border-line pt-2"><a href="/" target="_blank" rel="noreferrer" className="flex min-h-14 items-center gap-4 rounded-lg px-3 font-semibold hover:bg-paper"><IExternal className="h-6 w-6 text-muted" />Voir le site</a></li>
          <li><button onClick={logout} className="flex min-h-14 w-full items-center gap-4 rounded-lg px-3 font-semibold hover:bg-paper"><ILogout className="h-6 w-6 text-muted" />Se déconnecter</button></li>
        </ul>
      </Sheet>

      <AnimatePresence>{find ? <Finder key="find" pages={[...work, ...manage]} close={() => setFind(false)} /> : null}</AnimatePresence>
    </div>
  );
}

const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Recherche partout : personnes, écoles et pages. */
function Finder({ pages, close }: { pages: Item[]; close: () => void }) {
  const { rows, schools, byId, open } = useAdmin();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const s = flat(q.trim());
  const digits = s.replace(/\D/g, "");

  const hits = useMemo(() => {
    const people = s ? rows.filter((r) => flat(`${r.first_name} ${r.last_name} ${r.first_name} ${r.ref} ${r.wave_txn || ""}`).includes(s) || (digits.length > 3 && r.phone.replace(/\D/g, "").includes(digits))).slice(0, 7) : [];
    return [
      ...people.map((r) => ({ key: r.id, go: () => open(r.id, people.map((x) => x.id)), el: (
        <><Photo r={r} eager className="w-8 rounded" /><span className="min-w-0 flex-1"><b className="block truncate">{r.last_name} {r.first_name}</b><span className="block truncate text-sm text-muted">{origin(r, byId.get(r.school_id || ""))}</span></span><Badge status={r.status} /></>
      ) })),
      ...schools.filter((x) => s && flat(x.name).includes(s)).slice(0, 4).map((x) => ({ key: x.id, go: () => router.push(`/admin/ecoles/${x.id}`), el: <><ISchool className="mx-1.5 h-5 w-5 text-brand" /><b className="truncate">{x.name}</b></> })),
      ...pages.filter((p) => flat(p.t).includes(s)).map((p) => ({ key: p.href, go: () => router.push(p.href), el: <><p.I className="mx-1.5 h-5 w-5 text-muted" /><span className="font-semibold">{p.t}</span></> })),
    ];
  }, [s, digits, rows, schools, byId, open, pages, router]);

  const run = (i: number) => { const h = hits[i]; if (h) { close(); h.go(); } };
  return (
    <div className="fixed inset-0 z-[55] flex justify-center p-3 pt-[8dvh] sm:pt-[14dvh]">
      <motion.div className="absolute inset-0 bg-ink/50" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
      <motion.div ref={box} data-layer role="dialog" aria-modal="true" aria-label="Recherche"
        initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.2, ease: EASE }}
        className="relative flex max-h-[70dvh] w-full max-w-xl flex-col self-start overflow-hidden rounded-2xl bg-white shadow-2xl"
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((x) => Math.min(x + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt((x) => Math.max(x - 1, 0)); }
          if (e.key === "Enter") { e.preventDefault(); run(at); }
        }}>
        <div className="flex items-center gap-3 border-b border-line px-5">
          <ISearch className="h-5 w-5 text-muted" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} aria-label="Rechercher partout" placeholder="Nom, téléphone, code ou école" className="min-h-15 flex-1 bg-transparent text-lg !shadow-none !outline-none placeholder:text-[#7a8299]" />
          <button onClick={close} className="rounded-md border border-line px-2 py-1 text-xs font-semibold text-muted hover:bg-paper">Échap</button>
        </div>
        <ul className="overflow-y-auto p-2">
          {hits.map((h, i) => (
            <li key={h.key}><button tabIndex={-1} onClick={() => run(i)} onMouseMove={() => setAt(i)} aria-current={i === at || undefined}
              className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left ${i === at ? "bg-brand-50" : ""}`}>{h.el}</button></li>
          ))}
          {!hits.length ? <li className="px-4 py-8 text-center text-muted">Aucun résultat pour « {q} ».</li> : null}
        </ul>
      </motion.div>
    </div>
  );
}
