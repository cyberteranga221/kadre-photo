import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const UUID = /^[0-9a-f-]{36}$/i;

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Identifiant invalide" }, 400);
  const body = await req.json().catch(() => ({}));
  const status = body.status as string;
  if (!["pending", "approved", "rejected", "printed", "delivered"].includes(status)) return json({ error: "Statut invalide" }, 400);
  const reason = status === "rejected" ? String(body.reason || "").slice(0, 200) || null : null;
  const [row] = await sql`
    update kadre.submissions set status = ${status}, reject_reason = ${reason},
      reviewed_at = case when ${status} in ('approved','rejected') then now() else reviewed_at end,
      printed_at = case when ${status} = 'printed' then now() when ${status} = 'pending' then null else printed_at end
    where id = ${id} and (${status} <> 'delivered' or kind = 'express') returning id, status, reject_reason, reviewed_at, printed_at`;
  if (!row) return json({ error: "Introuvable" }, 404);
  return json({ row });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Identifiant invalide" }, 400);
  await sql.begin(async (tx) => {
    const [s] = await tx`delete from kadre.submissions where id = ${id} returning photo_id, receipt_id`;
    if (s) await tx`delete from kadre.files where id in (${s.photo_id}, ${s.receipt_id})`;
  });
  return json({ ok: true });
}
