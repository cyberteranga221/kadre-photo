import { z } from "zod";
import { sql, getSettings } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const schema = z.object({
  school_name: z.string().trim().min(1).max(80),
  price_fcfa: z.coerce.number().int().min(0).max(100000),
  online_payment: z.boolean(),
  wave_number: z.string().trim().max(30),
  wave_name: z.string().trim().max(60),
  wave_link: z.union([z.literal(""), z.string().trim().max(300).regex(/^https:\/\/pay\.wave\.com\//, "Lien Wave invalide")]),
  offers: z
    .array(z.object({ copies: z.coerce.number().int().min(1).max(30), price: z.coerce.number().int().min(0).max(100000) }))
    .min(1)
    .max(4),
  classes: z.array(z.string().trim().min(1).max(60)).max(200),
  copies_per_student: z.coerce.number().int().min(1).max(30),
  accepting: z.boolean(),
  message: z.string().trim().max(500),
});

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return json({ error: "Non autorisé" }, 401);
  return json({ settings: await getSettings() });
}

export async function PUT(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: "Réglages invalides : " + p.error.issues.map((i) => i.path.join(".")).join(", ") }, 422);
  const s = p.data;
  const classes = [...new Set(s.classes)];
  const offers = [...s.offers].sort((a, b) => a.copies - b.copies);
  if (new Set(offers.map((o) => o.copies)).size !== offers.length)
    return json({ error: "Deux formules ont le même nombre de photos." }, 422);
  const minPrice = Math.min(...offers.map((o) => o.price));
  await sql`update kadre.settings set school_name = ${s.school_name}, price_fcfa = ${minPrice}, offers = ${sql.json(offers)},
    online_payment = ${s.online_payment}, wave_number = ${s.wave_number}, wave_name = ${s.wave_name}, wave_link = ${s.wave_link}, classes = ${classes},
    copies_per_student = ${s.copies_per_student}, accepting = ${s.accepting}, message = ${s.message},
    updated_at = now() where id = 1`;
  return json({ settings: await getSettings() });
}
