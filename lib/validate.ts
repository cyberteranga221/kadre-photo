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
  class_name: z.string().trim().max(60).optional().default(""),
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
    .optional(), // absent quand l'élève a déjà payé en espèces
  consent: z.literal("on", { errorMap: () => ({ message: "Coche la case pour continuer" }) }),
  face_detected: z.enum(["0", "1"]).optional(),
  copies: z.coerce.number().int().min(1).max(30),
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
  return `PM-${s}`;
}
