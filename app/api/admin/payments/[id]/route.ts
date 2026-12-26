import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Identifiant invalide" }, 400);
  await sql`delete from kadre.school_payments where id = ${id}`;
  return json({ ok: true });
}
