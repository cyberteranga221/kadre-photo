"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IChevron, ICopy, IPlus, ISchool } from "@/components/Icons";
import { useAdmin } from "./store";
import { EMPTY, SchoolForm } from "./SchoolForm";
import { Empty, PageHead, Sheet } from "./ui";
import { api, balance, fcfa, plural } from "./shared";

export default function Schools() {
  const { schools, loading, load, flash } = useAdmin();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const add = <button className="btn btn-primary" onClick={() => setAdding(true)}><IPlus /> Ajouter une école</button>;
  return (
    <>
      <PageHead title="Écoles" sub="Chaque école a son lien à partager aux élèves.">{schools.length ? add : null}</PageHead>
      {loading ? <div className="skeleton h-64 rounded-xl" /> : !schools.length ? (
        <div className="box"><Empty I={ISchool} title="Aucune école pour l'instant" action={add}>Ajoute la première pour obtenir son lien à partager.</Empty></div>
      ) : (
        <div className="box overflow-hidden">
          <div className="hidden grid-cols-[1fr_7rem_8rem_8rem_7rem] gap-4 border-b border-line bg-paper px-5 py-2.5 text-sm font-semibold text-muted lg:grid" aria-hidden="true">
            <span>École</span><span className="text-right">Demandes</span><span className="text-right">Total dû</span><span className="text-right">Reste</span><span />
          </div>
          <ul className="divide-y divide-line">
            {schools.map((s) => (
              <li key={s.id} className="group relative grid items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-paper lg:grid-cols-[1fr_7rem_8rem_8rem_7rem]">
                <div className="min-w-0">
                  <Link href={`/admin/ecoles/${s.id}`} className="font-bold after:absolute after:inset-0">{s.name}</Link>
                  {s.accepting ? null : <span className="ml-2 rounded-md bg-danger-50 px-2 py-0.5 text-xs font-bold text-danger">Fermée</span>}
                  <p className="truncate text-sm text-muted">{plural(s.copies, "photo")} par élève, {s.online_payment ? "payées par Wave" : `${fcfa(s.price_fcfa)} par élève`}</p>
                </div>
                <p className="lg:text-right"><span className="text-muted lg:hidden">Demandes : </span><b className="tabular-nums">{s.total}</b>{s.pending ? <span className="text-sm text-warn max-lg:ml-2 lg:block">{s.pending} à vérifier</span> : null}</p>
                <p className="tabular-nums max-lg:hidden lg:text-right">{fcfa(s.billed)}</p>
                <p className="tabular-nums lg:text-right"><span className="text-muted lg:hidden">Reste à recevoir : </span><b>{fcfa(Math.max(0, balance(s)))}</b></p>
                <span className="flex items-center justify-end max-lg:absolute max-lg:right-3 max-lg:top-3">
                  <button className="icon-btn relative z-10 hover:!bg-line/60" title="Copier le lien" aria-label={`Copier le lien de ${s.name}`} onClick={() => { navigator.clipboard?.writeText(`${location.origin}/${s.slug}`); flash("Lien copié"); }}><ICopy /></button>
                  <IChevron className="h-5 w-5 text-muted transition-transform group-hover:translate-x-1" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Nouvelle école">
        <SchoolForm draft={EMPTY} submit="Créer le lien" onCancel={() => setAdding(false)} onSave={async (d) => {
          const r = await api<{ school: { id: string } }>("/api/admin/schools", "POST", d);
          if (!r.data) return flash(r.error!);
          await load();
          setAdding(false);
          flash("École ajoutée, son lien est prêt");
          router.push(`/admin/ecoles/${r.data.school.id}`);
        }} />
      </Sheet>
    </>
  );
}
