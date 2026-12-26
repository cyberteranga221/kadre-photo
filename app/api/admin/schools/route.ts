import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";
import { schoolSchema } from "@/lib/validate";
import { schoolSlug } from "@/lib/slug";

export const runtime = "nodejs";

/** billed : dû par l'école (demandes validées ou imprimées, hors paiements Wave des élèves). */
export async function GET(req: Request) {
  if (!(await isAdmin(req))) return json({ error: "Non autorisé" }, 401);
  const [schools, payments] = await Promise.all([
    sql`
      select sc.id, sc.slug, sc.name, sc.copies, sc.price_fcfa, sc.online_payment, sc.accepting, sc.message,
        (select count(*)::int from kadre.submissions s where s.school_id = sc.id) as total,
        (select count(*)::int from kadre.submissions s where s.school_id = sc.id and s.status = 'pending') as pending,
        (select count(*)::int from kadre.submissions s where s.school_id = sc.id
          and s.status in ('approved', 'printed') and s.wave_txn is null) as billed_students,
        (select coalesce(sum(s.amount_fcfa), 0)::int from kadre.submissions s where s.school_id = sc.id
          and s.status in ('approved', 'printed') and s.wave_txn is null) as billed,
        (select coalesce(sum(p.amount_fcfa), 0)::int from kadre.school_payments p where p.school_id = sc.id) as paid
      from kadre.schools sc order by sc.name`,
    sql`select id, school_id, amount_fcfa, note, created_at from kadre.school_payments order by created_at desc limit 1000`,
  ]);
  return json({ schools, payments });
}

export async function POST(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const p = schoolSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0].message }, 422);
  const s = p.data;
  const base = schoolSlug(s.name);
  for (let n = 1; n <= 20; n++) {
    const slug = n === 1 ? base : `${base.slice(0, 56)}-${n}`;
    const [row] = await sql`
      insert into kadre.schools (slug, name, copies, price_fcfa, online_payment, accepting, message)
      values (${slug}, ${s.name}, ${s.copies}, ${s.price_fcfa}, ${s.online_payment}, ${s.accepting}, ${s.message})
      on conflict (slug) do nothing returning id, slug`;
    if (row) return json({ school: row });
  }
  return json({ error: "Ce nom d'école est déjà utilisé." }, 409);
}
