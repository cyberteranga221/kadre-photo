"use client";

import { useEffect, useRef, useState } from "react";
import { ICheck } from "../Icons";
import { id } from "./Wall";

/** Vraies photos passées dans l'outil du site. x, y, w : cadrage trouvé, en part de la largeur de l'image. r : hauteur / largeur. */
const PEOPLE = [
  { raw: 5, id: 16, x: 0.1955, y: 0.0057, w: 0.6098, r: 1.2485, bg: "#bcbab6" },
  { raw: 1, id: 3, x: 0.3076, y: 0.1532, w: 0.4126, r: 1.5, bg: "#efebe8" },
  { raw: 2, id: 11, x: 0.2645, y: 0.0105, w: 0.256, r: 2 / 3, bg: "#86d3f2" },
  { raw: 3, id: 7, x: 0.3077, y: 0.2586, w: 0.4029, r: 1.5, bg: "#b9c4cd" },
  { raw: 4, id: 8, x: 0.5068, y: 0.0969, w: 0.242, r: 2 / 3, bg: "#dfe2e4" },
];
const STAGES = [
  { ms: 1500, t: "Placez votre visage" },
  { ms: 1300, t: "Visage trouvé" },
  { ms: 1500, t: "Cadrée en 35 × 45 mm" },
  { ms: 3000, t: "Prête à imprimer" },
];
// Tout est en cqw : 100 = largeur de l'écran du téléphone. Aperçu 100 × 133, repère 82 × 105,4 posé à (9, 14).
const VW = 82, VX = 9, VY = 14, PH = 133;

function place(p: (typeof PEOPLE)[number], framed: boolean) {
  const full = VW / p.w; // largeur de l'image une fois cadrée
  if (framed) return { full, x: VX - p.x * full, y: VY - p.y * full, k: 1 };
  const wide = Math.max(100, PH / p.r);
  const x = Math.min(0, Math.max(100 - wide, 50 - (p.x + p.w / 2) * wide));
  return { full, x, y: 0, k: wide / full };
}

export default function Studio() {
  const [who, setWho] = useState(0);
  const [stage, setStage] = useState(0);
  const [on, setOn] = useState(false); // animation seulement à l'écran
  const [all, setAll] = useState(false); // les autres photos se chargent après la première
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setStage(3);
    const o = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.2 });
    o.observe(box.current!);
    const t = setTimeout(() => setAll(true), 1500);
    return () => { o.disconnect(); clearTimeout(t); };
  }, []);

  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => {
      if (stage < 3) return setStage(stage + 1);
      setStage(0);
      setWho((who + 1) % PEOPLE.length);
    }, STAGES[stage].ms);
    return () => clearTimeout(t);
  }, [on, stage, who]);

  const p = PEOPLE[who];
  const wide = place(p, false);
  // Visage dans la vue large : c'est là que le repère vient se poser d'abord.
  const f = wide.full * wide.k;
  const face = { l: wide.x + (p.x + p.w * 0.2) * f, t: wide.y + (p.y + p.w * 0.1) * f, w: p.w * 0.6 * f, h: p.w * 0.8 * f };
  const frame = stage === 0 ? { l: 6, t: 8, w: 88, h: 117 } : stage === 1 ? face : { l: VX, t: VY, w: VW, h: (VW * 45) / 35 };

  return (
    <div ref={box} className="studio">
      <div role="img" aria-label="Démonstration : une photo prise au téléphone, le visage est trouvé, la photo est cadrée puis imprimée." className="studio-stage">
        {[0, 1].map((i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={id(p.id)} alt="" width={280} height={360} className={`studio-print studio-print-${i}`} data-out={stage === 3 || undefined} />
        ))}
        <div className="studio-phone">
          <div className="studio-screen">
            <div className="studio-bars">
              {STAGES.map((s, i) => <span key={i}><i style={{ transform: `scaleX(${i < stage || (i === stage && on) || stage === 3 ? 1 : 0})`, transitionDuration: i === stage ? `${s.ms}ms` : "0ms" }} /></span>)}
            </div>
            <div className="studio-view" style={{ background: p.bg }}>
              {PEOPLE.map((x, i) => {
                if (i !== who && !all) return null;
                const q = place(x, i === who && stage >= 2);
                return (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={`/photos/brut-${x.raw}.webp`} alt="" decoding="async"
                    style={{ width: `${q.full}cqw`, transform: `translate(${q.x}cqw, ${q.y}cqw) scale(${q.k})`, opacity: i === who ? 1 : 0, transition: i === who && stage ? undefined : "opacity .4s" }} />
                );
              })}
              <span className="studio-frame" data-lock={stage >= 1 || undefined} data-mask={stage >= 2 || undefined}
                style={{ left: `${frame.l}cqw`, top: `${frame.t}cqw`, width: `${frame.w}cqw`, height: `${frame.h}cqw` }}><i /><i /><i /><i /></span>
              {stage === 3 ? <span key={who} className="flash absolute inset-0 bg-white" /> : null}
            </div>
            <p className="studio-say" key={stage}>{stage ? <ICheck className="h-[1.1em] w-[1.1em]" /> : null}{STAGES[stage].t}</p>
            <span className="studio-shutter" data-on={stage === 3 || undefined} />
          </div>
        </div>
      </div>
      <div className="studio-people">
        {PEOPLE.map((x, i) => (
          <button key={i} type="button" aria-label={`Voir la démonstration avec la personne ${i + 1}`} aria-pressed={i === who} onClick={() => { setAll(true); setWho(i); setStage(0); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={id(x.id)} alt="" width={280} height={360} />
          </button>
        ))}
      </div>
    </div>
  );
}
