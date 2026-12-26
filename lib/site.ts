export const SITE = "https://sunuphoto.vercel.app";

/** 77 123 45 67 → 221771234567 (numéro sénégalais par défaut), pour les liens wa.me */
export function whatsapp(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^00/, "");
  return d.length === 9 ? `221${d}` : d;
}
