import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";
import { schoolSchema } from "@/lib/validate";

export const runtime = "nodejs";
const UUID = /^[0-9a-f-]{36}$/i;

/** Le lien (slug) ne change pas : il a déjà été partagé aux élèves. */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Identifiant invalide" }, 400);
  const p = schoolSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0].message }, 422);
  const s = p.data;
  const [row] = await sql`
    update kadre.schools set name = ${s.name}, copies = ${s.copies}, price_fcfa = ${s.price_fcfa},
      online_payment = ${s.online_payment}, accepting = ${s.accepting}, message = ${s.message}
    where id = ${id} returning id`;
  return row ? json({ ok: true }) : json({ error: "Introuvable" }, 404);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "Identifiant invalide" }, 400);
  try {
    await sql`delete from kadre.schools where id = ${id}`;
  } catch (e) {
    if ((e as { code?: string }).code === "23503")
      return json({ error: "Cette école a déjà des demandes ou des versements. Ferme plutôt ses envois." }, 409);
    throw e;
  }
  return json({ ok: true });
}
