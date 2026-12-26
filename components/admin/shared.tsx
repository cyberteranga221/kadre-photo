export type Status = "pending" | "approved" | "rejected" | "printed" | "delivered";
export type Row = {
  id: string; ref: string; first_name: string; last_name: string; school_id: string | null; phone: string;
  wave_txn: string | null; amount_fcfa: number; copies: number; photo_id: string; receipt_id: string | null; face_detected: boolean;
  status: Status; reject_reason: string | null; created_at: string; printed_at: string | null;
  /** express : photo urgente. Sans quartier, le client vient retirer. */
  kind: "school" | "express"; delivery_zone: string | null; delivery_address: string | null;
};
export type School = {
  id: string; slug: string; name: string; copies: number; price_fcfa: number; online_payment: boolean; accepting: boolean; message: string;
  total: number; pending: number; billed_students: number; billed: number; paid: number;
};
export type Payment = { id: string; school_id: string; amount_fcfa: number; note: string; created_at: string };

export const ST: Record<Status, { label: string; cls: string }> = {
  pending: { label: "À vérifier", cls: "bg-warn-50 text-warn" },
  approved: { label: "À imprimer", cls: "bg-brand-50 text-brand" },
  printed: { label: "Imprimée", cls: "bg-ok-50 text-ok" },
  delivered: { label: "Livrée", cls: "bg-line/60 text-ink" },
  rejected: { label: "Refusée", cls: "bg-danger-50 text-danger" },
};
export const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " F";
/** Provenance affichée : école, ou quartier d'une photo urgente. */
export const origin = (r: Row, school?: School) =>
  r.kind === "express" ? `Photo urgente, ${r.delivery_zone ?? "retrait"}` : school?.name ?? "Sans école";
export const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? "s" : ""}`;
export const when = (d: string) =>
  new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Appel à l'API admin. Renvoie les données, ou un message d'erreur à afficher. */
export async function api<T = Record<string, unknown>>(url: string, method = "GET", body?: unknown): Promise<{ data?: T; error?: string }> {
  const r = await fetch(url, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!r) return { error: "Connexion impossible. Réessaie." };
  if (r.status === 401) {
    location.href = "/admin/login";
    return { error: "Session expirée." };
  }
  const d = await r.json().catch(() => ({}));
  return r.ok ? { data: d as T } : { error: d.error || "Erreur, réessaie." };
}

export function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

/** Ce que l'école doit encore ; négatif si elle a payé d'avance. */
export const balance = (s: School) => s.billed - s.paid;
