import { getAdminSettings } from "@/lib/db";
import { isAdmin } from "@/lib/session";
import { json, sameOrigin } from "@/lib/security";
import { sendTest } from "@/lib/notify";

export const runtime = "nodejs";

/** E-mail d'essai, vers l'adresse enregistrée. */
export async function POST(req: Request) {
  if (!(await isAdmin(req)) || !sameOrigin(req)) return json({ error: "Non autorisé" }, 401);
  const { notify_email } = await getAdminSettings();
  if (!notify_email) return json({ error: "Enregistre d'abord ton adresse e-mail." }, 422);
  const error = await sendTest(notify_email);
  return error ? json({ error }, 502) : json({ ok: true });
}
