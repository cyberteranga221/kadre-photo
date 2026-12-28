import "server-only";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { sql } from "./db";
import { COLS, PER_SHEET as PER, ROWS, URGENT, arrange } from "./sheet";

const MM = 72 / 25.4;
const PAGE_W = 210 * MM, PAGE_H = 297 * MM;
const W = 35, H = 45, GX = 3, GY = 2;
const MX = (210 - COLS * W - (COLS - 1) * GX) / 2;
const MY = (297 - ROWS * H - (ROWS - 1) * GY) / 2;
const PX_W = 551, PX_H = 709; // 400 dpi

export type PdfRow = { /** livraison ou retrait, pour une photo urgente */ deliver: string | null; id: string; first_name: string; last_name: string; school: string; photo_id: string; ref: string; copies: number };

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

  const tiles = arrange(
    rows.map((x) => ({ ...x, first_name: plain(x.first_name), last_name: plain(x.last_name), school: plain(x.school), deliver: x.deliver && plain(x.deliver) })),
    opts.labels,
  );

  // Chargement des photos par lots
  const ids = [...new Set(rows.map((r) => r.photo_id))];
  const cache = new Map<string, Buffer>();
  for (let i = 0; i < ids.length; i += 40) {
    const batch = ids.slice(i, i + 40);
    const files = await sql<{ id: string; bytes: Buffer }[]>`select id, bytes from kadre.files where id in ${sql(batch)}`;
    await Promise.all(files.map(async (f) => cache.set(f.id, await prepare(f.bytes))));
  }

  const embedded = new Map<string, Awaited<ReturnType<PDFDocument["embedJpg"]>>>();
  // Photos numérotées à la suite sur toute l'impression : le même numéro est sur la photo et dans la liste.
  const places = new Map<string, { row: PdfRow; from: number; to: number; sheets: number[] }>();
  const sheets = Math.ceil(tiles.length / PER);
  const stamp = new Date().toLocaleString("fr-FR", { timeZone: "Africa/Dakar", dateStyle: "short", timeStyle: "short" });
  const grey = rgb(0.35, 0.35, 0.35);
  let num = 0;
  const numbers = new Map<number, string>(); // case -> numéro
  let page: PDFPage | null = null;
  tiles.forEach((t, i) => {
    if (i % PER === 0) {
      page = doc.addPage([PAGE_W, PAGE_H]);
      page.drawText(plain(`Feuille ${i / PER + 1} sur ${sheets}, imprimée le ${stamp}`), { x: MX * MM, y: PAGE_H - (MY - 1.5) * MM, size: 7, font: reg, color: grey });
    }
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
    numbers.set(i, String(++num));
    const sheet = Math.floor(i / PER) + 1;
    const place = places.get(t.row.id);
    if (!place) places.set(t.row.id, { row: t.row, from: num, to: num, sheets: [sheet] });
    else {
      place.to = num;
      if (!place.sheets.includes(sheet)) place.sheets.push(sheet);
    }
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
    // Petit numéro sur la photo, en bas à droite, à 1 mm des bords pour survivre à la découpe.
    const n = numbers.get(i)!, nw = bold.widthOfTextAtSize(n, 5.5) + 3, nx = x + (W - 1) * MM - nw, ny = y + 1 * MM;
    pages[Math.floor(i / PER)].drawRectangle({ x: nx, y: ny, width: nw, height: 6, color: rgb(1, 1, 1) });
    pages[Math.floor(i / PER)].drawText(n, { x: nx + 1.5, y: ny + 1.05, size: 5.5, font: bold, color: rgb(0.1, 0.1, 0.1) });
  }

  // Feuille de distribution : numéros des photos, petit portrait et nom
  if (opts.index && places.size) {
    const ink = rgb(0.1, 0.1, 0.1), left = 18 * MM, right = PAGE_W - 18 * MM, tx = left + 50 * MM, ROW = 12 * MM;
    let p = doc.addPage([PAGE_W, PAGE_H]);
    let y = PAGE_H - 20 * MM;
    const room = (h: number) => {
      if (y - h > 12 * MM) return false;
      p = doc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 15 * MM;
      return true;
    };
    p.drawText("Feuille de distribution", { x: left, y, size: 16, font: bold, color: ink });
    p.drawText(plain(`${opts.title}, imprimé le ${stamp}`), { x: left, y: y - 15, size: 9, font: reg, color: grey });
    p.drawText("Chaque numéro est écrit sur la photo, en bas à droite.", { x: left, y: y - 27, size: 9, font: reg, color: grey });
    y -= 38;
    let school = "";
    for (const { row, from, to, sheets: on } of places.values()) {
      const extra: string[] = [];
      for (let d = row.deliver || ""; d; d = d.slice(75)) extra.push(d.slice(0, 75));
      const h = Math.max(ROW, (12 + 10 * (extra.length + 1)) + 8);
      const fresh = row.school !== school;
      const moved = room(h + (fresh ? 24 : 0));
      if (row.school && (fresh || moved)) {
        p.drawText(row.school + (fresh ? "" : " (suite)"), { x: left, y: y - 14, size: 11, font: bold, color: ink });
        y -= 22;
      }
      school = row.school;
      p.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 0.4, color: rgb(0.8, 0.8, 0.8) });
      p.drawText(from === to ? `Photo ${from}` : `Photos ${from} ${to === from + 1 ? "et" : "à"} ${to}`, { x: left, y: y - 15, size: 11, font: bold, color: ink });
      p.drawText(on.length > 1 ? `Feuilles ${on.join(" et ")}` : `Feuille ${on[0]}`, { x: left, y: y - 26, size: 8, font: reg, color: grey });
      const img = embedded.get(row.photo_id);
      if (img) p.drawImage(img, { x: tx - 12 * MM, y: y - 11 * MM, width: 7.8 * MM, height: 10 * MM });
      const name = `${row.last_name} ${row.first_name}`;
      p.drawText(name, { x: tx, y: y - 15, size: fit(bold, name, 11, right - tx), font: bold, color: ink });
      [`${row.copies} photo${row.copies > 1 ? "s" : ""}, code ${row.ref}`, ...extra].forEach((t, k) => p.drawText(t, { x: tx, y: y - 26 - 10 * k, size: 8, font: reg, color: grey }));
      y -= h;
    }
  }
  return doc.save();
}
