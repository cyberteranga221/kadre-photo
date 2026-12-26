import { sql, getSettings } from "@/lib/db";
import { hit, ipHash, json, rateLimited, sameOrigin } from "@/lib/security";
import { processPhoto, processReceipt, ImageError } from "@/lib/images";
import { submissionSchema, normTxn, titleCase, makeRef } from "@/lib/validate";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Requête refusée." }, 403);
  const len = Number(req.headers.get("content-length") || 0);
  if (len > 4_200_000) return json({ error: "Envoi trop lourd. Réessaie avec des images plus légères." }, 413);

  const key = await ipHash(req);
  if (await rateLimited("submit", key, 6, 60))
    return json({ error: "Trop d'envois depuis cet appareil. Réessaie dans une heure." }, 429);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "Formulaire illisible." }, 400);
  }
  if (form.get("website")) return json({ ok: true, ref: "PM-00000" }); // pot de miel anti-robot

  const settings = await getSettings();
  if (!settings.accepting) return json({ error: "Les inscriptions sont fermées pour le moment." }, 403);
  if (!settings.wave_number && !settings.wave_link) return json({ error: "Le paiement n'est pas encore configuré." }, 503);

  const raw = Object.fromEntries(
    ["first_name", "last_name", "class_name", "phone", "wave_txn", "consent", "face_detected", "copies"].map((k) => [
      k,
      typeof form.get(k) === "string" ? (form.get(k) as string) : undefined,
    ]),
  );
  const parsed = submissionSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return json({ error: "Vérifie les champs indiqués.", fields }, 422);
  }
  const d = parsed.data;
  const offer = (settings.offers || []).find((o) => o.copies === d.copies);
  if (!offer) return json({ error: "Choisis une formule.", fields: { copies: "Formule invalide" } }, 422);

  let photo, receipt;
  try {
    photo = await processPhoto(form.get("photo") as File);
  } catch (e) {
    return json({ error: e instanceof ImageError ? e.message : "Photo illisible.", fields: { photo: "Photo invalide" } }, 422);
  }
  try {
    receipt = await processReceipt(form.get("receipt") as File);
  } catch (e) {
    return json({ error: e instanceof ImageError ? e.message : "Capture illisible.", fields: { receipt: "Capture invalide" } }, 422);
  }

  const txnNorm = normTxn(d.wave_txn);
  if (txnNorm.length < 4) return json({ error: "Identifiant de transaction invalide.", fields: { wave_txn: "Invalide" } }, 422);

  await hit("submit", key);

  for (let attempt = 0; attempt < 4; attempt++) {
    const ref = makeRef();
    try {
      await sql.begin(async (tx) => {
        const [p] = await tx`insert into kadre.files (mime, bytes, width, height)
          values (${photo.mime}, ${photo.bytes}, ${photo.width}, ${photo.height}) returning id`;
        const [r] = await tx`insert into kadre.files (mime, bytes, width, height)
          values (${receipt.mime}, ${receipt.bytes}, ${receipt.width}, ${receipt.height}) returning id`;
        await tx`insert into kadre.submissions
          (ref, first_name, last_name, class_name, phone, wave_txn, wave_txn_norm, amount_fcfa, copies,
           photo_id, receipt_id, face_detected, ip_hash)
          values (${ref}, ${titleCase(d.first_name)}, ${d.last_name.trim().toUpperCase()}, ${d.class_name},
           ${d.phone}, ${d.wave_txn}, ${txnNorm}, ${offer.price}, ${offer.copies},
           ${p.id}, ${r.id}, ${d.face_detected === "1"}, ${key})`;
      });
      return json({ ok: true, ref });
    } catch (e: unknown) {
      const err = e as { code?: string; constraint_name?: string };
      if (err.code === "23505" && err.constraint_name?.includes("wave_txn"))
        return json(
          { error: "Cet identifiant de transaction Wave a déjà été utilisé.", fields: { wave_txn: "Déjà utilisé" } },
          409,
        );
      if (err.code === "23505") continue; // collision de référence : on réessaie
      console.error("submit", e);
      return json({ error: "Erreur du serveur, réessaie dans un instant." }, 500);
    }
  }
  return json({ error: "Erreur du serveur, réessaie." }, 500);
}
