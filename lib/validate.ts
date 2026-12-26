import { z } from "zod";

const name = z
  .string()
  .trim()
  .min(1, "Champ obligatoire")
  .max(60, "Trop long")
  .regex(/^[\p{L}][\p{L} '’.-]*$/u, "Lettres uniquement");

export const submissionSchema = z.object({
  first_name: name,
  last_name: name,
  school: z.string().max(60).optional(), // absent pour une photo urgente
  phone: z
    .string()
    .transform((s) => s.replace(/[\s.()-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{9,15}$/, "Numéro invalide")),
  wave_txn: z
    .string()
    .trim()
    .min(4, "Identifiant trop court")
    .max(60, "Identifiant trop long")
    .regex(/^[A-Za-z0-9_.\-/ ]+$/, "Caractères non valides")
    .optional(), // absent quand l'école encaisse
  consent: z.literal("on", { errorMap: () => ({ message: "Cochez la case pour continuer" }) }),
  face_detected: z.enum(["0", "1"]).optional(),
});

export function normTxn(t: string) {
  return t.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function titleCase(s: string) {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_m, p, c) => p + c.toUpperCase());
}

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function makeRef() {
  let s = "";
  const a = new Uint32Array(5);
  crypto.getRandomValues(a);
  for (const n of a) s += ALPHA[n % ALPHA.length];
  return `SP-${s}`;
}

const francs = z.number().int().min(0).max(100000);
export const expressSchema = z
  .object({
    enabled: z.boolean(),
    price: francs,
    copies: z.number().int().min(1).max(30),
    delay: z.string().trim().max(60),
    pickup: z.string().trim().max(150),
    zones: z.array(z.object({ name: z.string().trim().min(1, "Donne un nom à chaque quartier").max(60), fee: francs })).max(60),
  })
  .refine((x) => new Set(x.zones.map((z) => z.name.toLowerCase())).size === x.zones.length, "Un quartier est écrit deux fois")
  .refine((x) => !x.enabled || x.price > 0, "Mets le prix des photos urgentes avant de les ouvrir")
  .refine((x) => !x.enabled || x.pickup || x.zones.length, "Ajoute un quartier ou une adresse de retrait avant d'ouvrir");

export const schoolSchema = z.object({
  name: z.string().trim().min(2, "Donne le nom de l'école").max(80),
  copies: z.number().int().min(1).max(30),
  price_fcfa: z.number().int().min(0).max(100000),
  online_payment: z.boolean(),
  accepting: z.boolean(),
  message: z.string().trim().max(500),
});
