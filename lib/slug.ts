/** Adresses déjà prises par le site : une école ne peut pas les utiliser. */
const RESERVED = new Set(["admin", "api", "suivi", "e", "ecole", "ecoles", "photo-urgente", "urgent"]);

/** « Auto-École du Plateau » → « auto-ecole-du-plateau » */
export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}

export function schoolSlug(name: string) {
  const s = slugify(name);
  return RESERVED.has(s) || !s ? `ecole-${s || "partenaire"}` : s;
}
