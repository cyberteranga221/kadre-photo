"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const RATIO = 35 / 45; // largeur / hauteur
const OUT_W = 1050;
const OUT_H = 1350;
const MP_VERSION = "0.10.22-rc.20250304";

type Box = { x: number; y: number; w: number; h: number };
type Crop = { cx: number; cy: number; h: number }; // centre + hauteur, en pixels de l'image

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let detectorPromise: Promise<any> | null = null;
function getDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const files = await vision.FilesetResolver.forVisionTasks(
        `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`,
      );
      return vision.FaceDetector.createFromOptions(files, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.5,
      });
    })().catch((e) => {
      detectorPromise = null;
      throw e;
    });
  }
  return detectorPromise;
}

/** Précharge le détecteur pendant que l'élève remplit le formulaire. */
export function preloadDetector() {
  getDetector().catch(() => {});
}

function clampCrop(c: Crop, iw: number, ih: number): Crop {
  const maxH = Math.min(ih, iw / RATIO);
  const h = Math.max(Math.min(c.h, maxH), Math.min(220, maxH));
  const w = h * RATIO;
  const cx = Math.min(Math.max(c.cx, w / 2), iw - w / 2);
  const cy = Math.min(Math.max(c.cy, h / 2), ih - h / 2);
  return { cx, cy, h };
}

function cropFromFace(f: Box, iw: number, ih: number): Crop {
  const h = f.h / 0.4; // le visage occupe ~40 % de la hauteur (cadrage photo d'identité)
  const top = f.y + f.h / 2 - 0.46 * h;
  return clampCrop({ cx: f.x + f.w / 2, cy: top + h / 2, h }, iw, ih);
}

export type CropResult = { blob: Blob; face: boolean };

export default function PhotoCropper({
  file,
  onChange,
}: {
  file: File;
  onChange: (r: CropResult | null) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [face, setFace] = useState<"loading" | "found" | "none" | "error">("loading");
  const [loadErr, setLoadErr] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Un doigt déplace, deux doigts agrandissent. gap : écart entre les doigts au début du geste.
  const drag = useRef<{ x: number; y: number; gap: number; c: Crop } | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const exportTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chargement de l'image
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      setImg(im);
      setLoadErr("");
    };
    im.onerror = () => setLoadErr("Impossible de lire cette photo. Essayez une photo au format JPG.");
    im.src = url;
    setFace("loading");
    setCrop(null);
    onChange(null);
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // Détection du visage
  useEffect(() => {
    if (!img) return;
    let cancelled = false;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const fallback = clampCrop({ cx: iw / 2, cy: ih * 0.42, h: Math.min(ih, iw / RATIO) * 0.85 }, iw, ih);
    setCrop(fallback);
    getDetector()
      .then((det) => {
        if (cancelled) return;
        const res = det.detect(img);
        const best = [...(res.detections || [])].sort(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (a: any, b: any) => b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height,
        )[0];
        if (!best) return setFace("none");
        const b = best.boundingBox;
        setCrop(cropFromFace({ x: b.originX, y: b.originY, w: b.width, h: b.height }, iw, ih));
        setFace("found");
      })
      .catch(() => !cancelled && setFace("error"));
    return () => {
      cancelled = true;
    };
  }, [img]);

  // Dessin de l'aperçu + export
  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv || !img || !crop) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = cv.clientWidth, cssH = cv.clientHeight;
    if (!cssW) return; // étape cachée
    if (cv.width !== Math.round(cssW * dpr)) {
      cv.width = Math.round(cssW * dpr);
      cv.height = Math.round(cssH * dpr);
    }
    const ctx = cv.getContext("2d")!;
    const w = crop.h * RATIO;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, crop.cx - w / 2, crop.cy - crop.h / 2, w, crop.h, 0, 0, cv.width, cv.height);
  }, [img, crop]);

  useEffect(() => {
    draw();
    if (!img || !crop) return;
    if (exportTimer.current) clearTimeout(exportTimer.current);
    exportTimer.current = setTimeout(() => {
      const out = document.createElement("canvas");
      out.width = OUT_W;
      out.height = OUT_H;
      const ctx = out.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      const w = crop.h * RATIO;
      ctx.drawImage(img, crop.cx - w / 2, crop.cy - crop.h / 2, w, crop.h, 0, 0, OUT_W, OUT_H);
      out.toBlob((b) => b && onChange({ blob: b, face: face === "found" }), "image/jpeg", 0.92);
    }, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw, img, crop, face]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const o = new ResizeObserver(() => draw());
    o.observe(cv);
    return () => o.disconnect();
  }, [draw]);

  if (loadErr) return <p className="err">{loadErr}</p>;
  if (!img || !crop) return <div className="skeleton aspect-[35/45] w-full max-w-[240px] rounded" />;

  const iw = img.naturalWidth, ih = img.naturalHeight;
  const maxH = Math.min(ih, iw / RATIO);
  const minH = Math.min(220, maxH);
  const zoom = maxH === minH ? 0 : (maxH - crop.h) / (maxH - minH);

  const middle = () => {
    const f = [...fingers.current.values()];
    const [a, b] = [f[0], f[1] ?? f[0]];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const grab = (c: Crop) => { drag.current = fingers.current.size ? { ...middle(), c } : null; };

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <div className="relative w-full max-w-[240px] shrink-0 overflow-hidden rounded-lg ring-1 ring-ink/25">
        <canvas
          ref={canvasRef}
          className="crop-frame block aspect-[35/45] w-full cursor-grab bg-line active:cursor-grabbing"
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            grab(crop);
          }}
          onPointerMove={(e) => {
            if (!drag.current || !fingers.current.has(e.pointerId)) return;
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const d = drag.current, m = middle();
            const h = d.gap && m.gap ? (d.c.h * d.gap) / m.gap : d.c.h;
            const k = h / canvasRef.current!.clientHeight;
            setCrop(clampCrop({ h, cx: d.c.cx - (m.x - d.x) * k, cy: d.c.cy - (m.y - d.y) * k }, iw, ih));
          }}
          onPointerUp={(e) => { fingers.current.delete(e.pointerId); grab(crop); }}
          onPointerCancel={(e) => { fingers.current.delete(e.pointerId); grab(crop); }}
          aria-label="Aperçu de la photo recadrée. Faites glisser pour ajuster."
        />
        {/* Repères : ovale du visage et coins de coupe */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 35 45" aria-hidden="true">
          <ellipse cx="17.5" cy="19" rx="8.2" ry="10.8" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth=".3" strokeDasharray="1 .8" />
          <path d="M1.5 6V1.5H6M33.5 6V1.5H29M1.5 39v4.5H6M33.5 39v4.5H29" fill="none" stroke="#fff" strokeWidth=".6" />
        </svg>
        {face === "loading" ? <div className="scan-line" /> : null}
      </div>

      <div className="w-full flex-1 space-y-5">
        <FaceBadge state={face} />
        <p>Faites glisser la photo pour l&apos;ajuster. Le visage doit être droit, au centre de l&apos;ovale.</p>
        <div>
          <label className="label" htmlFor="zoom">Taille du visage</label>
          <input
            id="zoom"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={zoom}
            onChange={(e) => {
              const z = Number(e.target.value);
              setCrop(clampCrop({ ...crop, h: maxH - z * (maxH - minH) }, iw, ih));
            }}
            className="h-8 w-full accent-brand"
          />
        </div>
      </div>
    </div>
  );
}

const FACE = {
  loading: ["bg-paper text-ink", "Recherche du visage"],
  found: ["bg-ok-50 text-ok", "Visage trouvé, photo cadrée"],
  none: ["bg-warn-50 text-warn", "Aucun visage trouvé. Reprenez la photo de face, bien éclairée."],
  error: ["bg-warn-50 text-warn", "Le cadrage automatique est indisponible. Ajustez la photo à la main."],
} as const;

function FaceBadge({ state }: { state: keyof typeof FACE }) {
  return <p role="status" className={`rounded-lg px-4 py-3 font-semibold ${FACE[state][0]}`}>{FACE[state][1]}</p>;
}
