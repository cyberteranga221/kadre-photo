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
  const drag = useRef<{ x: number; y: number; c: Crop } | null>(null);
  const exportTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chargement de l'image
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      setImg(im);
      setLoadErr("");
    };
    im.onerror = () => setLoadErr("Impossible de lire cette photo. Essaie une photo au format JPG.");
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
    const onResize = () => draw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [draw]);

  if (loadErr) return <p className="err">{loadErr}</p>;
  if (!img || !crop) return <div className="skeleton aspect-[35/45] w-full max-w-[260px] rounded-2xl" />;

  const iw = img.naturalWidth, ih = img.naturalHeight;
  const maxH = Math.min(ih, iw / RATIO);
  const minH = Math.min(220, maxH);
  const zoom = maxH === minH ? 0 : (maxH - crop.h) / (maxH - minH);

  return (
    <div className="animate-fade flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <div className="relative w-full max-w-[260px] overflow-hidden rounded-2xl shadow-2xl shadow-black/15 ring-4 ring-white">
        <canvas
          ref={canvasRef}
          className="crop-frame block aspect-[35/45] w-full cursor-grab bg-line active:cursor-grabbing"
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, c: crop };
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const cv = canvasRef.current!;
            const k = drag.current.c.h / cv.clientHeight;
            setCrop(
              clampCrop(
                {
                  ...drag.current.c,
                  cx: drag.current.c.cx - (e.clientX - drag.current.x) * k,
                  cy: drag.current.c.cy - (e.clientY - drag.current.y) * k,
                },
                iw,
                ih,
              ),
            );
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          aria-label="Aperçu de la photo recadrée. Fais glisser pour ajuster."
        />
        {/* Repère ovale du visage */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 35 45" aria-hidden="true">
          <ellipse cx="17.5" cy="19" rx="8.2" ry="10.8" fill="none" stroke="white" strokeOpacity=".75" strokeWidth=".35" strokeDasharray="1 .8" />
          <g fill="none" stroke={face === "found" ? "#22a58b" : "#f2a93b"} strokeWidth=".8" strokeLinecap="round" style={{ transition: "stroke .4s" }}>
            <path d="M2 6V2h4M33 6V2h-4M2 39v4h4M33 39v4h-4" />
          </g>
        </svg>
        {face === "loading" ? <div className="scan-line" /> : null}
        <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
          3,5 × 4,5 cm
        </span>
      </div>

      <div className="w-full flex-1 space-y-3 text-sm">
        <FaceBadge state={face} />
        <div>
          <label className="label" htmlFor="zoom">Zoom</label>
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
            className="w-full accent-[#0e6b5c]"
          />
        </div>
        <p className="text-muted">
          Fais glisser la photo pour l&apos;ajuster. Le visage doit être bien droit, au centre de l&apos;ovale.
        </p>
      </div>
    </div>
  );
}

function FaceBadge({ state }: { state: "loading" | "found" | "none" | "error" }) {
  const map = {
    loading: ["bg-paper text-muted", "Recherche du visage…", "⏳"],
    found: ["bg-brand-50 text-brand", "Visage détecté, photo cadrée automatiquement", "✓"],
    none: ["bg-sun-50 text-[#8a5a0b]", "Aucun visage détecté : reprends la photo de face, bien éclairée", "!"],
    error: ["bg-sun-50 text-[#8a5a0b]", "Cadrage automatique indisponible : ajuste à la main", "!"],
  } as const;
  const [cls, txt, ic] = map[state];
  return (
    <div key={state} className={`animate-pop flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold ${cls}`}>
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${state === "found" ? "bg-brand text-white" : state === "loading" ? "pulse-dot bg-white" : "bg-sun text-ink"}`}>{ic}</span>
      {txt}
    </div>
  );
}
