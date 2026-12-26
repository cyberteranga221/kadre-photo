import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return json({ error: "Non autorisé" }, 401);
  const rows = await sql`
    select id, ref, first_name, last_name, school_id, phone, wave_txn, amount_fcfa, copies,
           photo_id, receipt_id, face_detected, status, reject_reason,
           created_at, reviewed_at, printed_at, kind, delivery_zone, delivery_address
    from kadre.submissions order by created_at desc limit 3000`;
  // Sert à savoir si un e-mail est utile (voir lib/notify.ts).
  await sql`update kadre.settings set admin_seen_at = now()
    where id = 1 and (admin_seen_at is null or admin_seen_at < now() - interval '10 seconds')`;
  return json({ rows });
}
