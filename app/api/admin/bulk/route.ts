import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { ids, status } = await req.json().catch(() => ({}));
  if (!Array.isArray(ids) || !ids.length || ids.length > 3000 || !ids.every((i) => /^[0-9a-f-]{36}$/i.test(i)))
    return json({ error: "Sélection invalide" }, 400);
  if (!["pending", "approved", "printed"].includes(status)) return json({ error: "Action invalide" }, 400);
  const rows = await sql`
    update kadre.submissions set status = ${status}, reject_reason = null,
      reviewed_at = case when ${status} = 'approved' then now() else reviewed_at end,
      printed_at = case when ${status} = 'printed' then now() when ${status} = 'pending' then null else printed_at end
    where id in ${sql(ids)} returning id`;
  return json({ updated: rows.length });
}
