import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return json({ error: "Non autorisé" }, 401);
  const rows = await sql`
    select id, ref, first_name, last_name, class_name, phone, wave_txn, amount_fcfa, copies,
           photo_id, receipt_id, face_detected, status, reject_reason,
           created_at, reviewed_at, printed_at
    from kadre.submissions order by created_at desc limit 3000`;
  return json({ rows });
}
