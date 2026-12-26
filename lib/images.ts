import "server-only";
import sharp from "sharp";

export const PHOTO_W = 1050; // 35 mm à 762 dpi : large marge pour l'impression
export const PHOTO_H = 1350; // 45 mm
const MAX_BYTES = 6 * 1024 * 1024;
const OK = new Set(["jpeg", "png", "webp", "heif"]);

export class ImageError extends Error {}

async function check(file: File) {
  if (!(file instanceof File) || file.size === 0) throw new ImageError("Fichier manquant.");
  if (file.size > MAX_BYTES) throw new ImageError("Image trop lourde (6 Mo maximum).");
  const buf = Buffer.from(await file.arrayBuffer());
  let meta;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    throw new ImageError("Ce fichier n'est pas une image valide.");
  }
  if (!meta.format || !OK.has(meta.format)) throw new ImageError("Format d'image non accepté (JPG ou PNG).");
  return buf;
}

/** Photo d'identité : ré-encodée (supprime les métadonnées EXIF/GPS), au format 35×45. */
export async function processPhoto(file: File) {
  const buf = await check(file);
  const img = sharp(buf, { limitInputPixels: 40_000_000 }).rotate();
  const m = await img.metadata();
  if ((m.width ?? 0) < 300 || (m.height ?? 0) < 380) throw new ImageError("Photo trop petite, reprends-la de plus près.");
  const out = await img
    .resize(PHOTO_W, PHOTO_H, { fit: "cover", position: "centre" })
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
  return { bytes: out, width: PHOTO_W, height: PHOTO_H, mime: "image/jpeg" };
}

/** Capture du paiement : ré-encodée et réduite. */
export async function processReceipt(file: File) {
  const buf = await check(file);
  const out = await sharp(buf, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  return { bytes: out.data, width: out.info.width, height: out.info.height, mime: "image/jpeg" };
}
