"use client";

import Link from "next/link";
import { useState } from "react";
import { IPlus, IWallet } from "@/components/Icons";
import { useAdmin } from "./store";
import { PaymentForm } from "./SchoolForm";
import PaymentList from "./PaymentList";
import { Empty, PageHead, Panel, Sheet } from "./ui";
import { balance, fcfa, plural } from "./shared";

export default function Payments() {
  const { schools, payments, rows, loading } = useAdmin();
  const [pay, setPay] = useState(false);
  const due = schools.reduce((n, s) => n + Math.max(0, balance(s)), 0);
  const paid = schools.reduce((n, s) => n + s.paid, 0);
  const ok = rows.filter((r) => (r.wave_txn || r.kind === "express") && ["approved", "printed", "delivered"].includes(r.status));
  const wave = ok.reduce((n, r) => n + r.amount_fcfa, 0);
  const list = schools.filter((s) => s.billed || s.paid).sort((a, b) => balance(b) - balance(a));
  if (loading) return <><PageHead title="Paiements" /><div className="skeleton h-96 rounded-xl" /></>;
  return (
    <>
      <PageHead title="Paiements" sub="Ce que les écoles te doivent et ce que tu as déjà reçu.">
        {schools.length ? <button className="btn btn-primary" onClick={() => setPay(true)}><IPlus /> Noter un versement</button> : null}
      </PageHead>
      <dl className="box grid overflow-hidden sm:grid-cols-3">
        {([["Reste à recevoir", due, "des écoles"], ["Versé par les écoles", paid, plural(payments.length, "versement")], ["Payé par Wave", wave, `${plural(ok.length, "demande")} validée${ok.length > 1 ? "s" : ""}`]] as const).map(([k, v, d]) => (
          <div key={k} className="border-line p-5 max-sm:[&:not(:first-child)]:border-t sm:[&:not(:first-child)]:border-l">
            <dt className="font-semibold text-muted">{k}</dt><dd className="text-[1.75rem] font-extrabold leading-tight tracking-tight">{fcfa(v)}</dd><dd className="text-sm text-muted">{d}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Par école">
          {list.length ? (
            <ul className="divide-y divide-line">
              {list.map((s) => {
                const share = s.billed ? Math.min(100, (s.paid / s.billed) * 100) : 100;
                return (
                  <li key={s.id}><Link href={`/admin/ecoles/${s.id}`} className="block px-5 py-3.5 transition-colors hover:bg-paper">
                    <span className="flex justify-between gap-3"><b className="truncate">{s.name}</b><b className="shrink-0 tabular-nums">{fcfa(Math.max(0, balance(s)))}</b></span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-brand/15"><span className="block h-full rounded-full bg-brand" style={{ width: `${share}%` }} /></span>
                    <span className="mt-1.5 block text-sm text-muted">{fcfa(s.paid)} versés sur {fcfa(s.billed)}{balance(s) < 0 ? `, avance de ${fcfa(-balance(s))}` : ""}</span>
                  </Link></li>
                );
              })}
            </ul>
          ) : <Empty I={IWallet} title="Rien à recevoir">Le montant dû par une école monte à chaque photo que tu valides.</Empty>}
        </Panel>
        <Panel title="Versements reçus">{payments.length ? <PaymentList list={payments} names /> : <Empty I={IWallet} title="Aucun versement noté">Note ici chaque somme que l&apos;école te remet.</Empty>}</Panel>
      </div>
      <Sheet open={pay} onClose={() => setPay(false)} title="Versement reçu" width={440}><PaymentForm done={() => setPay(false)} /></Sheet>
    </>
  );
}
