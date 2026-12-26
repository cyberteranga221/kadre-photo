"use client";

import { ITrash } from "@/components/Icons";
import { useAdmin } from "./store";
import { api, fcfa, when, type Payment } from "./shared";

export default function PaymentList({ list, names }: { list: Payment[]; names?: boolean }) {
  const { load, flash, ask, byId } = useAdmin();
  return (
    <ul className="divide-y divide-line">
      {list.map((p) => (
        <li key={p.id} className="flex items-center gap-3 py-2 pl-5 pr-2">
          <span className="min-w-0 flex-1">
            <b className="block truncate">{names ? byId.get(p.school_id)?.name : fcfa(p.amount_fcfa)}</b>
            <span className="block truncate text-sm text-muted">{when(p.created_at)}{p.note ? `, ${p.note}` : ""}</span>
          </span>
          {names ? <b className="tabular-nums">{fcfa(p.amount_fcfa)}</b> : null}
          <button aria-label={`Supprimer le versement de ${fcfa(p.amount_fcfa)}`} className="icon-btn text-muted hover:text-danger"
            onClick={async () => {
              if (!(await ask({ title: "Supprimer ce versement ?", body: `Les ${fcfa(p.amount_fcfa)} seront de nouveau comptés comme dus.`, action: "Supprimer" }))) return;
              const r = await api(`/api/admin/payments/${p.id}`, "DELETE");
              if (r.error) return flash(r.error);
              await load();
              flash("Versement supprimé");
            }}><ITrash className="h-4 w-4" /></button>
        </li>
      ))}
    </ul>
  );
}
