import { after } from "next/server";
import { sql, expressOpen, getSchool, getSettings } from "@/lib/db";
import { notifyExpress, notifySchool } from "@/lib/notify";
import { hit, ipHash, json, rateLimited, sameOrigin } from "@/lib/security";
import { processPhoto, processReceipt, ImageError } from "@/lib/images";
import { submissionSchema, normTxn, titleCase, makeRef } from "@/lib/validate";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Requête refusée." }, 403);
  const len = Number(req.headers.get("content-length") || 0);
  if (len > 4_200_000) return json({ error: "Envoi trop lourd. Réessayez avec des images plus légères." }, 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "Formulaire illisible." }, 400);
  }
  // Champ piège invisible. Un remplissage automatique peut le toucher : on le dit, plutôt que de faire croire à un envoi réussi.
  if (form.get("website")) return json({ error: "Envoi refusé. Rechargez la page et remplissez le formulaire à la main." }, 400);

  // Prix et nombre de photos viennent toujours de nos réglages, jamais du formulaire.
  let order: { school_id: string | null; copies: number; price: number; online: boolean; zone: string | null; address: string | null };
  const school = form.get("kind") === "express" ? null : await getSchool(String(form.get("school") || ""));
  if (form.get("kind") === "express") {
    const s = await getSettings();
    if (!expressOpen(s)) return json({ error: "Les commandes en ligne sont fermées pour le moment." }, 403);
    const x = s.express;
    const zoneName = String(form.get("zone") || "");
    const zone = x.zones.find((z) => z.name === zoneName);
    const address = String(form.get("address") || "").trim().slice(0, 200);
    if (zoneName ? !zone : !x.pickup) return json({ error: "Choisissez comment recevoir vos photos.", fields: { zone: "Choisissez votre quartier" } }, 422);
    if (zone && address.length < 3) return json({ error: "Vérifiez les champs indiqués.", fields: { address: "Entrez votre adresse" } }, 422);
    order = { school_id: null, copies: x.copies, price: x.price + (zone?.fee ?? 0), online: true, zone: zone?.name ?? null, address: zone ? address : null };
  } else {
    if (!school) return json({ error: "École introuvable. Vérifiez le lien reçu." }, 404);
    if (!school.accepting) return json({ error: "Les envois sont fermés pour le moment." }, 403);
    if (school.online_payment) {
      const s = await getSettings();
      if (!s.wave_number && !s.wave_link) return json({ error: "Le paiement n'est pas encore configuré." }, 503);
    }
    order = { school_id: school.id, copies: school.copies, price: school.price_fcfa, online: school.online_payment, zone: null, address: null };
  }

  // Sans reçu Wave, rien ne freine les abus, mais toute une classe peut envoyer
  // depuis le même Wi-Fi. La limite par connexion est donc plus large.
  const key = await ipHash(req);
  if (await rateLimited("submit", key, order.online ? 6 : 40, 60))
    return json({ error: "Trop d'envois depuis cette connexion. Réessayez dans une heure." }, 429);

  const raw = Object.fromEntries(
    ["first_name", "last_name", "school", "phone", "wave_txn", "consent", "face_detected"].map((k) => [
      k,
      typeof form.get(k) === "string" ? (form.get(k) as string) : undefined,
    ]),
  );
  const parsed = submissionSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return json({ error: "Vérifiez les champs indiqués.", fields }, 422);
  }
  const d = parsed.data;
  // Commande directe : enregistrée avant le paiement, que l'admin vérifie dans Wave.
  // Un élève qui avait déjà payé par Wave quand le réglage a changé garde son reçu.
  const wave = d.wave_txn !== undefined;
  if (school && order.online && !wave)
    return json({ error: "Le paiement se fait maintenant par Wave. Rechargez la page pour continuer." }, 409);

  let photo;
  let receipt: Awaited<ReturnType<typeof processReceipt>> | null = null;
  try {
    photo = await processPhoto(form.get("photo") as File);
  } catch (e) {
    return json({ error: e instanceof ImageError ? e.message : "Photo illisible.", fields: { photo: "Photo invalide" } }, 422);
  }
  try {
    if (wave) receipt = await processReceipt(form.get("receipt") as File);
  } catch (e) {
    return json({ error: e instanceof ImageError ? e.message : "Capture illisible.", fields: { receipt: "Capture invalide" } }, 422);
  }

  const txnNorm = d.wave_txn === undefined ? null : normTxn(d.wave_txn);
  if (txnNorm !== null && txnNorm.length < 4) return json({ error: "Identifiant de transaction invalide.", fields: { wave_txn: "Invalide" } }, 422);

  await hit("submit", key);

  for (let attempt = 0; attempt < 4; attempt++) {
    const ref = makeRef();
    try {
      await sql.begin(async (tx) => {
        const [p] = await tx`insert into kadre.files (mime, bytes, width, height)
          values (${photo.mime}, ${photo.bytes}, ${photo.width}, ${photo.height}) returning id`;
        let receiptId: string | null = null;
        if (receipt) {
          const [r] = await tx`insert into kadre.files (mime, bytes, width, height)
            values (${receipt.mime}, ${receipt.bytes}, ${receipt.width}, ${receipt.height}) returning id`;
          receiptId = r.id;
        }
        await tx`insert into kadre.submissions
          (ref, first_name, last_name, class_name, phone, wave_txn, wave_txn_norm, amount_fcfa, copies, school_id,
           kind, delivery_zone, delivery_address, photo_id, receipt_id, face_detected, ip_hash)
          values (${ref}, ${titleCase(d.first_name)}, ${d.last_name.trim().toUpperCase()}, ${""},
           ${d.phone}, ${d.wave_txn ?? null}, ${txnNorm}, ${order.price}, ${order.copies}, ${order.school_id},
           ${school ? "school" : "express"}, ${order.zone}, ${order.address},           ${p.id}, ${receiptId}, ${d.face_detected === "1"}, ${key})`;
      });
      // Après la réponse : un e-mail lent ou refusé ne gêne jamais l'envoi.
      after(() =>
        (school
          ? notifySchool(school.name)
          : notifyExpress({
              name: `${titleCase(d.first_name)} ${d.last_name.trim().toUpperCase()}`, phone: d.phone, amount: order.price, ref,
              where: order.zone ? `Livraison : ${order.zone}, ${order.address}` : "Retrait sur place",
            })
        ).catch((e) => console.error("notify", e)),
      );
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
      return json({ error: "Erreur du serveur, réessayez dans un instant." }, 500);
    }
  }
  return json({ error: "Erreur du serveur, réessayez." }, 500);
}
