"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ICheck, IChevron, IInbox } from "@/components/Icons";
import Activity from "@/components/admin/Activity";
import { useAdmin } from "@/components/admin/store";
import { Badge, Empty, PageHead, Panel, Photo } from "@/components/admin/ui";
import { api, balance, fcfa, origin, plural, when } from "@/components/admin/shared";

type Setup = { notify_email: string; contact_phone: string; express: { enabled: boolean } };

export default function Home() {
  const { rows, schools, loading, byId, open } = useAdmin();
  const [setup, setSetup] = useState<Setup | null>(null);
  useEffect(() => { api<{ settings: Setup }>("/api/admin/settings").then((r) => r.data && setSetup(r.data.settings)); }, []);

  const n = useMemo(() => {
    const by = (s: string) => rows.filter((r) => r.status === s);
    const print = by("approved");
    return {
      pending: by("pending").length,
      urgent: by("pending").filter((r) => r.kind === "express").length,
      print: print.length,
      photos: print.reduce((a, r) => a + r.copies, 0),
      deliver: by("printed").filter((r) => r.kind === "express").length,
    };
  }, [rows]);
  const owing = schools.filter((s) => balance(s) > 0).sort((a, b) => balance(b) - balance(a));
  const due = owing.reduce((a, s) => a + balance(s), 0);

  const tasks = [
    { href: "/admin/demandes", k: "À vérifier", v: n.pending, d: n.urgent ? `dont ${plural(n.urgent, "urgente")}` : n.pending ? "Contrôle les photos reçues" : "Tout est vérifié" },
    { href: "/admin/impression", k: "À imprimer", v: n.print, d: n.print ? `${plural(n.photos, "photo")} à sortir` : "Rien en attente" },
    { href: "/admin/livraisons", k: "À remettre", v: n.deliver, d: n.deliver ? "Photos urgentes imprimées" : "Aucune livraison en cours" },
    { href: "/admin/paiements", k: "À recevoir", v: fcfa(due), d: owing.length ? `de ${plural(owing.length, "école")}` : "Aucun reste dû" },
  ];
  const steps = setup ? [
    { ok: schools.length > 0, t: "Ajouter une école", href: "/admin/ecoles" },
    { ok: !!setup.notify_email, t: "Recevoir un e-mail à chaque demande", href: "/admin/reglages#notifications" },
    { ok: !!setup.contact_phone, t: "Afficher ton WhatsApp aux écoles", href: "/admin/reglages#contact" },
    { ok: setup.express.enabled, t: "Ouvrir les photos urgentes", href: "/admin/reglages#urgent" },
  ] : [];
  const left = steps.filter((s) => !s.ok).length;

  return (
    <>
      <PageHead title="Accueil" sub={new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())} />

      <section aria-label="À faire" className="box grid grid-cols-2 overflow-hidden xl:grid-cols-4">
        {tasks.map((t) => (
          <Link key={t.k} href={t.href} className="group relative flex items-center justify-between gap-3 border-line p-4 sm:p-5 transition-colors hover:bg-brand-50 max-xl:[&:nth-child(n+3)]:border-t max-xl:even:border-l xl:[&:not(:first-child)]:border-l">
            <span className="min-w-0 self-start">
              <span className="block font-semibold text-muted">{t.k}</span>
              {loading ? <span className="skeleton my-1.5 block h-8 w-16 rounded" /> : <span className="block text-[2rem] font-extrabold leading-tight tracking-tight">{t.v}</span>}
              <span className="block text-sm text-muted">{loading ? "\u00a0" : t.d}</span>
            </span>
            <IChevron className="h-5 w-5 shrink-0 max-sm:hidden text-muted transition-transform group-hover:translate-x-1 group-hover:text-brand" />
          </Link>
        ))}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Demandes reçues, 14 derniers jours"><Activity rows={rows} loading={loading} /></Panel>
          <Panel title="Dernières demandes" action={rows.length ? <Link href="/admin/demandes?statut=all" className="text-sm font-semibold text-brand hover:underline">Tout voir</Link> : null}>
            {loading ? <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12 rounded" />)}</div> : rows.length ? (
              <ul className="divide-y divide-line">
                {rows.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <button onClick={() => open(r.id, rows.slice(0, 6).map((x) => x.id))} className="flex w-full items-center gap-4 px-5 py-2.5 text-left transition-colors hover:bg-paper">
                      <Photo r={r} className="w-9 rounded" />
                      <span className="min-w-0 flex-1"><b className="block truncate">{r.last_name} {r.first_name}</b><span className="block truncate text-sm text-muted">{origin(r, byId.get(r.school_id || ""))}</span></span>
                      <span className="text-sm text-muted max-sm:hidden">{when(r.created_at)}</span>
                      <Badge status={r.status} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : <Empty I={IInbox} title="Aucune demande pour l'instant">Partage le lien d&apos;une école pour recevoir les premières photos.</Empty>}
          </Panel>
        </div>

        <div className="space-y-6">
          {left ? (
            <Panel title="Pour bien démarrer" action={<span className="text-sm font-semibold text-muted tabular-nums">{steps.length - left} sur {steps.length}</span>}>
              <ul className="p-2">
                {steps.map((s) => (
                  <li key={s.t}>
                    <Link href={s.href} className="flex min-h-12 items-center gap-3 rounded-lg px-3 transition-colors hover:bg-paper">
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${s.ok ? "bg-ok text-white" : "border-2 border-[#aab1c2]"}`}>{s.ok ? <ICheck className="h-3.5 w-3.5" /> : null}</span>
                      <span className={s.ok ? "text-muted line-through" : "font-semibold"}>{s.t}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel title="Reste à recevoir" action={<Link href="/admin/paiements" className="text-sm font-semibold text-brand hover:underline">Paiements</Link>}>
            {owing.length ? (
              <ul className="divide-y divide-line">
                {owing.slice(0, 6).map((s) => (
                  <li key={s.id}><Link href={`/admin/ecoles/${s.id}`} className="flex min-h-14 items-center justify-between gap-3 px-5 transition-colors hover:bg-paper">
                    <span className="truncate font-semibold">{s.name}</span><b className="shrink-0 tabular-nums">{fcfa(balance(s))}</b>
                  </Link></li>
                ))}
              </ul>
            ) : <p className="p-5 text-muted">Les écoles ne te doivent rien. Le montant monte à chaque photo validée.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
