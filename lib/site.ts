export const SITE = "https://sunuphoto.vercel.app";

/** 77 123 45 67 → 221771234567 (numéro sénégalais par défaut), pour les liens wa.me */
export function whatsapp(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^00/, "");
  return d.length === 9 ? `221${d}` : d;
}

/** Règles de la photo : page d'envoi et message de refus. */
export const PHOTO_RULES = ["Mur clair et uni derrière vous", "Visage de face, bien droit", "Lumière devant vous, sans ombre", "Sans lunettes de soleil ni casquette"];
export const NO_PAYMENT = "Paiement introuvable";

/** Message WhatsApp déjà écrit pour une demande refusée. */
export function rejectMessage(
  r: { ref: string; first_name: string; reject_reason: string | null; kind: "school" | "express" },
  school?: { slug: string; online_payment: boolean },
) {
  const hello = `Bonjour ${r.first_name.trim()},`;
  if (r.reject_reason === NO_PAYMENT) {
    return [hello, `Nous n'avons pas trouvé le paiement de votre demande ${r.ref}.`, "Si vous avez déjà payé, répondez à ce message avec la capture du reçu Wave.", "SunuPhoto"].join("\n\n");
  }
  const link = r.kind === "express" ? `${SITE}/photo-urgente` : school ? `${SITE}/${school.slug}` : SITE;
  return [
    hello,
    `Votre photo d'identité a été refusée.${r.reject_reason ? `\nMotif : ${r.reject_reason}` : ""}`,
    `Merci de refaire la photo en respectant ces règles :\n${PHOTO_RULES.map((t) => `- ${t}`).join("\n")}`,
    `Envoyez votre nouvelle photo ici :\n${link}`,
    ...(r.kind === "express" || school?.online_payment ? ["Si vous avez déjà payé, ne payez pas une deuxième fois : répondez à ce message."] : []),
    "SunuPhoto",
  ].join("\n\n");
}
