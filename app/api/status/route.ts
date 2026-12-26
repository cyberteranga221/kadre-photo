import { sql } from "@/lib/db";
import { hit, ipHash, json, rateLimited, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Requête refusée." }, 403);
  const key = await ipHash(req);
  if (await rateLimited("status", key, 30, 60)) return json({ error: "Trop de recherches, réessaie plus tard." }, 429);
  await hit("status", key);
  const body = await req.json().catch(() => ({}));
  const ref = String(body.ref || "").trim().toUpperCase().replace(/\s/g, "");
  const phone = String(body.phone || "").replace(/\D/g, "");
  if (!/^(PM|KD)-[A-Z0-9]{5}$/.test(ref) || phone.length < 4) return json({ error: "Code ou téléphone invalide." }, 422);
  const [s] = await sql<{ status: string; first_name: string; class_name: string; reject_reason: string | null; phone: string }[]>`
    select status, first_name, class_name, reject_reason, phone from kadre.submissions where ref = ${ref}`;
  if (!s || !s.phone.replace(/\D/g, "").endsWith(phone.slice(-4)))
    return json({ error: "Aucune demande trouvée avec ces informations." }, 404);
  return json({ status: s.status, first_name: s.first_name, class_name: s.class_name, reject_reason: s.reject_reason });
}
