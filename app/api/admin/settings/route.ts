import { z } from "zod";
import { sql, getSettings } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const schema = z.object({
  wave_number: z.string().trim().max(30),
  wave_name: z.string().trim().max(60),
  wave_link: z.union([z.literal(""), z.string().trim().max(300).regex(/^https:\/\/pay\.wave\.com\//, "Lien Wave invalide")]),
  contact_phone: z.union([z.literal(""), z.string().trim().max(25).regex(/^\+?[\d\s.()-]{9,}$/, "Numéro invalide")]),
});

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return json({ error: "Non autorisé" }, 401);
  return json({ settings: await getSettings() });
}

export async function PUT(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0].message }, 422);
  const s = p.data;
  await sql`update kadre.settings set wave_number = ${s.wave_number}, wave_name = ${s.wave_name},
    wave_link = ${s.wave_link}, contact_phone = ${s.contact_phone}, updated_at = now() where id = 1`;
  return json({ settings: await getSettings() });
}
