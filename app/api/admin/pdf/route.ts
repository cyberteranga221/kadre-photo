import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";
import { buildPdf, type PdfRow } from "@/lib/pdf";
import { URGENT } from "@/lib/sheet";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const body = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  if (!ids.length || ids.length > 1500 || !ids.every((i) => /^[0-9a-f-]{36}$/i.test(i)))
    return json({ error: "Sélection invalide" }, 400);
  const rows = await sql<PdfRow[]>`
    select s.id, s.first_name, s.last_name, case when s.kind = 'express' then ${URGENT} else coalesce(sc.name, '') end as school, s.photo_id, s.ref, s.copies,
      case when s.kind = 'express' then concat_ws(', ', coalesce(s.delivery_zone, 'Retrait'), s.delivery_address, s.phone) end as deliver
    from kadre.submissions s left join kadre.schools sc on sc.id = s.school_id
    where s.id in ${sql(ids)} and s.status in ('approved', 'printed')`;
  if (!rows.length) return json({ error: "Aucune photo validée dans la sélection." }, 400);
  const schools = [...new Set(rows.map((r) => r.school))];
  const bytes = await buildPdf(rows, {
    labels: body.labels !== false,
    index: body.index !== false,
    title: `${schools.length === 1 && schools[0] ? schools[0] : "SunuPhoto"} — ${rows.length} demande${rows.length > 1 ? "s" : ""}`,
  });
  if (body.markPrinted) {
    await sql`update kadre.submissions set status = 'printed', printed_at = now()
              where id in ${sql(rows.map((r) => r.id))}`;
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="photos_3.5x4.5_A4_${rows.length}demandes_${stamp}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
