/** Mise en page des feuilles A4, partagée par le PDF et l'aperçu de l'admin. */
export const COLS = 5, ROWS = 6, PER_SHEET = COLS * ROWS;

/** Groupe des commandes de particuliers. */
export const URGENT = "Photos urgentes";

type Item = { first_name: string; last_name: string; school: string; copies: number };
export type Tile<T> = { kind: "label"; text: string; count: number } | { kind: "photo"; row: T };

/** Ordre : école, nom, prénom. Une case de séparation par école dès qu'il y en a plusieurs. */
export function arrange<T extends Item>(rows: T[], labels = true): Tile<T>[] {
  const groups = new Map<string, T[]>();
  for (const r of rows) groups.set(r.school, [...(groups.get(r.school) || []), r]);
  const tiles: Tile<T>[] = [];
  for (const [text, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"))) {
    list.sort((a, b) => a.last_name.localeCompare(b.last_name, "fr") || a.first_name.localeCompare(b.first_name, "fr"));
    if (labels && text && groups.size > 1) tiles.push({ kind: "label", text, count: list.length });
    for (const row of list) for (let c = 0; c < Math.max(1, row.copies); c++) tiles.push({ kind: "photo", row });
  }
  return tiles;
}
