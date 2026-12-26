import { z } from "zod";
import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const schema = z.object({ amount_fcfa: z.number().int().min(1).max(100_000_000), note: z.string().trim().max(120) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Identifiant invalide" }, 400);
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: "Montant invalide" }, 422);
  const [row] = await sql`
    insert into kadre.school_payments (school_id, amount_fcfa, note)
    select id, ${p.data.amount_fcfa}, ${p.data.note} from kadre.schools where id = ${id} returning id`;
  return row ? json({ ok: true }) : json({ error: "École introuvable" }, 404);
}
