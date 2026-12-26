import "server-only";
import { sql } from "./db";
import { hit, rateLimited } from "./security";
import { SITE } from "./site";

// Le compte d'envoi sert aussi à d'autres sites : on n'épuise pas son quota du jour.
const MAX_PER_DAY = 40;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Envoie un e-mail à l'admin. Renvoie un message d'erreur, ou null si c'est parti. */
async function mail(to: string, subject: string, lines: string[]): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "L'envoi d'e-mails n'est pas encore branché.";
  if (await rateLimited("mail", "all", MAX_PER_DAY, 24 * 60)) return "Trop d'e-mails envoyés aujourd'hui.";
  await hit("mail", "all");
  const url = `${SITE}/admin`;
  const r = await fetch(`${process.env.RESEND_URL || "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      from: process.env.NOTIFY_FROM || "SunuPhoto <onboarding@resend.dev>",
      to: [to],
      subject,
      text: `${lines.join("\n")}\n\n${url}`,
      html: `<div style="font:16px/1.5 Arial,sans-serif;color:#11182b">${lines.map((l) => `<p style="margin:0 0 8px">${esc(l)}</p>`).join("")}<p style="margin:20px 0"><a href="${url}" style="background:#1c3faa;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Ouvrir les demandes</a></p></div>`,
    }),
  }).catch(() => null);
  if (r?.ok) return null;
  console.error("mail", r?.status, (await r?.text().catch(() => ""))?.slice(0, 300));
  if (r?.status === 403) return "Adresse refusée. Utilise l'adresse e-mail de ton compte Resend.";
  return "L'e-mail n'est pas parti. Réessaie dans un instant.";
}

export const sendTest = (to: string) =>
  mail(to, "SunuPhoto : essai réussi", ["Les notifications marchent. Tu recevras un e-mail comme celui-ci à chaque nouvelle demande."]);

/** Photo urgente : un e-mail à chaque fois. */
export async function notifyExpress(o: { name: string; phone: string; where: string; amount: number; ref: string }) {
  const [s] = await sql<{ notify_email: string }[]>`select notify_email from kadre.settings where id = 1`;
  if (!s?.notify_email) return;
  await mail(s.notify_email, `Photo urgente : ${o.name}`, [
    `${o.name} a commandé des photos.`, `Téléphone : ${o.phone}`, o.where, `Avant d'imprimer, vérifie que ${o.amount} F sont bien arrivés sur ton Wave.`, `Code : ${o.ref}`,
  ]);
}

/**
 * Écoles : un seul e-mail tant que l'admin n'a pas rouvert ses demandes, et aucun
 * s'il est en train de les regarder. Un rappel part au bout de 3 heures.
 */
export async function notifySchool(school: string) {
  const [s] = await sql<{ notify_email: string }[]>`
    update kadre.settings set notified_at = now()
    where id = 1 and notify_email <> ''
      and (admin_seen_at is null or admin_seen_at < now() - interval '30 seconds')
      and (notified_at is null or notified_at < admin_seen_at or notified_at < now() - interval '3 hours')
    returning notify_email`;
  if (!s) return;
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from kadre.submissions where status = 'pending'`;
  await mail(s.notify_email, `Nouvelle photo : ${school}`, [
    `Un élève de ${school} vient d'envoyer sa photo.`,
    `${n} demande${n > 1 ? "s" : ""} à vérifier.`,
    "Les prochaines demandes d'écoles ne t'enverront pas d'autre e-mail avant ta prochaine visite.",
  ]);
}
