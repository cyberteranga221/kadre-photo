"use client";

import { IPlus, ITrash } from "@/components/Icons";
import { F, fcfa } from "./shared";

export type Express = { enabled: boolean; price: number; copies: number; delay: string; pickup: string; zones: { name: string; fee: number }[] };

/** Réglages des photos urgentes : prix, quartiers livrés, retrait. */
export default function ExpressSettings({ x, set }: { x: Express; set: (x: Express) => void }) {
  const zone = (i: number, z: Partial<Express["zones"][number]>) => set({ ...x, zones: x.zones.map((o, k) => (k === i ? { ...o, ...z } : o)) });
  const num = (v: string) => Number(v.replace(/\D/g, "").slice(0, 6));
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold">Photo urgente</h2>
        <p className="mt-1 text-muted">Une personne commande elle-même, paie par Wave, puis tu livres ou elle vient retirer.</p>
      </div>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="peer sr-only" checked={x.enabled} onChange={(e) => set({ ...x, enabled: e.target.checked })} />
        <span className="switch peer-focus-visible:ring-3 peer-focus-visible:ring-brand/40" data-on={x.enabled} />
        <span className="font-semibold">{x.enabled ? "La page est ouverte et affichée sur l'accueil" : "La page est fermée"}</span>
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <F label="Prix des photos (FCFA)" hint="Sans la livraison."><input className="field" inputMode="numeric" value={x.price || ""} onChange={(e) => set({ ...x, price: num(e.target.value) })} /></F>
        <F label="Nombre de photos"><input className="field" type="number" min={1} max={30} required value={x.copies || ""} onChange={(e) => set({ ...x, copies: Number(e.target.value) })} /></F>
      </div>
      <F label="Délai annoncé (facultatif)" hint="Écris seulement un délai que tu peux tenir."><input className="field" maxLength={60} placeholder="ex. dans la journée avant 16 h" value={x.delay} onChange={(e) => set({ ...x, delay: e.target.value })} /></F>
      <div role="group" aria-labelledby="zones">
        <span id="zones" className="label">Quartiers livrés</span>
        {x.zones.length ? (
          <ul className="mb-3 space-y-2">
            {x.zones.map((z, i) => (
              <li key={i} className="flex items-center gap-2">
                <input className="field min-w-0 flex-1" aria-label={`Quartier ${i + 1}`} placeholder="Quartier" maxLength={60} value={z.name} onChange={(e) => zone(i, { name: e.target.value })} />
                <input className="field max-w-32" aria-label={`Livraison du quartier ${i + 1}, en FCFA`} placeholder="Livraison" inputMode="numeric" value={z.fee || ""} onChange={(e) => zone(i, { fee: num(e.target.value) })} />
                <button type="button" aria-label={`Retirer le quartier ${z.name || i + 1}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-white hover:text-danger"
                  onClick={() => set({ ...x, zones: x.zones.filter((_, k) => k !== i) })}><ITrash className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        ) : null}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ ...x, zones: [...x.zones, { name: "", fee: 0 }] })}><IPlus className="h-4 w-4" /> Ajouter un quartier</button>
        <p className="mt-2 text-sm text-muted">
          {x.zones.length && x.price
            ? `Le client de ${x.zones[0].name || "ce quartier"} paiera ${fcfa(x.price + x.zones[0].fee)} en tout.`
            : "Mets à côté du quartier ce que coûte la livraison. Laisse vide si elle est comprise."}
        </p>
      </div>
      <F label="Adresse de retrait (facultatif)" hint="Affichée à tous. Laisse vide si on ne peut pas venir retirer."><input className="field" maxLength={150} value={x.pickup} onChange={(e) => set({ ...x, pickup: e.target.value })} /></F>
    </section>
  );
}
