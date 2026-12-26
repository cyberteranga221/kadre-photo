import "server-only";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { sql } from "./db";

const MM = 72 / 25.4;
const PAGE_W = 210 * MM, PAGE_H = 297 * MM;
const W = 35, H = 45, COLS = 5, ROWS = 6, GX = 3, GY = 2;
const MX = (210 - COLS * W - (COLS - 1) * GX) / 2;
const MY = (297 - ROWS * H - (ROWS - 1) * GY) / 2;
const PER = COLS * ROWS;
const PX_W = 551, PX_H = 709; // 400 dpi

/** Groupe des commandes de particuliers. */
export const URGENT = "Photos urgentes";

export type PdfRow = { /** livraison ou retrait, pour une photo urgente */ deliver: string | null; id: string; first_name: string; last_name: string; school: string; photo_id: string; ref: string; copies: number };

type Tile = { kind: "label"; text: string; count: number } | { kind: "photo"; row: PdfRow };

/** Éclaire légèrement une photo sous-exposée (toute l'image, jamais le visage seul). */
async function prepare(bytes: Buffer) {
  const small = await sharp(bytes).resize(120, 154, { fit: "fill" }).greyscale().raw().toBuffer();
  let sum = 0;
  for (const v of small) sum += v;
  const mean = sum / small.length;
  let img = sharp(bytes).resize(PX_W, PX_H, { fit: "cover" });
  if (mean < 140) {
    const g = Math.max(0.75, Math.min(1, Math.log(150 / 255) / Math.log(mean / 255)));
    img = img.gamma(2.2, 2.2 / g); // courbe de gamma douce
  }
  return img.jpeg({ quality: 90 }).toBuffer();
}

function cell(i: number) {
  const k = i % PER, col = k % COLS, row = Math.floor(k / COLS);
  const x = (MX + col * (W + GX)) * MM;
  const yTop = (MY + row * (H + GY)) * MM;
  return { x, y: PAGE_H - yTop - H * MM };
}

/** Les polices du PDF ne connaissent que l'alphabet latin courant : ŋ, emojis, etc. feraient échouer tout le PDF. */
function plain(s: string) {
  return s
    .replace(/ŋ/g, "n").replace(/Ŋ/g, "N").replace(/[‘’]/g, "'").replace(/\s+/g, " ")
    .replace(/[^\x20-\x7e\xa0-\xff—œŒ]/gu, (c) => c.normalize("NFD").replace(/[^\x20-\x7e]/g, ""));
}

function fit(font: PDFFont, text: string, size: number, max: number) {
  let s = size;
  while (s > 6 && font.widthOfTextAtSize(text, s) > max) s -= 0.5;
  return s;
}

export async function buildPdf(rows: PdfRow[], opts: { labels: boolean; index: boolean; title: string }) {
  const doc = await PDFDocument.create();
  doc.setTitle(opts.title);
  doc.setCreator("SunuPhoto");
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg = await doc.embedFont(StandardFonts.Helvetica);

  // Ordre : école, nom, prénom
  const groups = new Map<string, PdfRow[]>();
  for (const x of rows) {
    const r = { ...x, first_name: plain(x.first_name), last_name: plain(x.last_name), school: plain(x.school), deliver: x.deliver && plain(x.deliver) };
    if (!groups.has(r.school)) groups.set(r.school, []);
    groups.get(r.school)!.push(r);
  }
  const tiles: Tile[] = [];
  for (const [cls, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"))) {
    list.sort((a, b) => a.last_name.localeCompare(b.last_name, "fr") || a.first_name.localeCompare(b.first_name, "fr"));
    if (opts.labels && cls && groups.size > 1) tiles.push({ kind: "label", text: cls, count: list.length });
    for (const r of list) for (let c = 0; c < Math.max(1, r.copies); c++) tiles.push({ kind: "photo", row: r });
  }

  // Chargement des photos par lots
  const ids = [...new Set(rows.map((r) => r.photo_id))];
  const cache = new Map<string, Buffer>();
  for (let i = 0; i < ids.length; i += 40) {
    const batch = ids.slice(i, i + 40);
    const files = await sql<{ id: string; bytes: Buffer }[]>`select id, bytes from kadre.files where id in ${sql(batch)}`;
    await Promise.all(files.map(async (f) => cache.set(f.id, await prepare(f.bytes))));
  }

  const embedded = new Map<string, Awaited<ReturnType<PDFDocument["embedJpg"]>>>();
  const where: { row: PdfRow; page: number; pos: number }[] = [];
  let page: PDFPage | null = null;
  tiles.forEach((t, i) => {
    if (i % PER === 0) page = doc.addPage([PAGE_W, PAGE_H]);
    const { x, y } = cell(i);
    const p = page!;
    if (t.kind === "label") {
      p.drawRectangle({ x, y, width: W * MM, height: H * MM, color: rgb(0.96, 0.96, 0.94), borderColor: rgb(0.2, 0.2, 0.2), borderWidth: 0.8 });
      const size = fit(bold, t.text, 15, W * MM - 8);
      p.drawText(t.text, { x: x + (W * MM - bold.widthOfTextAtSize(t.text, size)) / 2, y: y + (H * MM) / 2, size, font: bold, color: rgb(0.08, 0.08, 0.08) });
      const sub = `${t.count} ${t.text === URGENT ? "demande" : "élève"}${t.count > 1 ? "s" : ""}`;
      p.drawText(sub, { x: x + (W * MM - reg.widthOfTextAtSize(sub, 8)) / 2, y: y + (H * MM) / 2 - 16, size: 8, font: reg, color: rgb(0.35, 0.35, 0.35) });
      return;
    }
    where.push({ row: t.row, page: Math.floor(i / PER) + 1, pos: (i % PER) + 1 });
    p.drawRectangle({ x: x - 0.4, y: y - 0.4, width: W * MM + 0.8, height: H * MM + 0.8, borderColor: rgb(0.75, 0.75, 0.75), borderWidth: 0.4 });
  });

  // Intégration des images (asynchrone, après la mise en page)
  const pages = doc.getPages();
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (t.kind !== "photo") continue;
    const buf = cache.get(t.row.photo_id);
    if (!buf) continue;
    let img = embedded.get(t.row.photo_id);
    if (!img) {
      img = await doc.embedJpg(buf);
      embedded.set(t.row.photo_id, img);
    }
    const { x, y } = cell(i);
    pages[Math.floor(i / PER)].drawImage(img, { x, y, width: W * MM, height: H * MM });
  }

  // Feuille de distribution
  if (opts.index && where.length) {
    let p = doc.addPage([PAGE_W, PAGE_H]);
    let y = PAGE_H - 20 * MM;
    const line = (txt: string, f: PDFFont, s: number, c = rgb(0.1, 0.1, 0.1)) => {
      if (y < 15 * MM) {
        p = doc.addPage([PAGE_W, PAGE_H]);
        y = PAGE_H - 20 * MM;
      }
      p.drawText(txt, { x: 18 * MM, y, size: s, font: f, color: c });
      y -= s + 5;
    };
    line("Feuille de distribution", bold, 16);
    line(`${plain(opts.title)} — ${new Date().toLocaleDateString("fr-FR")}`, reg, 9, rgb(0.4, 0.4, 0.4));
    y -= 6;
    let cls = "";
    const seen = new Set<string>();
    for (const w of where) {
      if (seen.has(w.row.id)) continue;
      seen.add(w.row.id);
      if (w.row.school !== cls) {
        cls = w.row.school;
        if (cls) {
          y -= 4;
          line(cls, bold, 11);
        }
      }
      line(`p.${w.page} n°${String(w.pos).padStart(2, " ")}   ${w.row.last_name} ${w.row.first_name}   ×${w.row.copies}   (${w.row.ref})`, reg, 9);
      if (w.row.deliver) for (let d = w.row.deliver; d; d = d.slice(95)) line(`          ${d.slice(0, 95)}`, reg, 9, rgb(0.35, 0.35, 0.35));
    }
  }
  return doc.save();
}
