import { sql, getSettings } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";
import { buildPdf, type PdfRow } from "@/lib/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const body = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  if (!ids.length || ids.length > 1500 || !ids.every((i) => /^[0-9a-f-]{36}$/i.test(i)))
    return json({ error: "Sélection invalide" }, 400);
  const rows = await sql<PdfRow[]>`
    select id, first_name, last_name, class_name, photo_id, ref, copies from kadre.submissions
    where id in ${sql(ids)} and status in ('approved', 'printed')`;
  if (!rows.length) return json({ error: "Aucune photo validée dans la sélection." }, 400);
  const s = await getSettings();
  const bytes = await buildPdf(rows, {
    labels: body.labels !== false,
    index: body.index !== false,
    title: `${s.school_name} — ${rows.length} élève${rows.length > 1 ? "s" : ""}`,
  });
  if (body.markPrinted) {
    await sql`update kadre.submissions set status = 'printed', printed_at = now()
              where id in ${sql(rows.map((r) => r.id))}`;
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="photos_3.5x4.5_A4_${rows.length}eleves_${stamp}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
