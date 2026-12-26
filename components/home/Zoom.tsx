"use client";

import { useEffect, useRef, useState } from "react";
import { id } from "./Wall";

const STEPS = [
  { t: "Un visage, bien cadré", d: "Notre outil trouve le visage et le place au bon endroit. Nous contrôlons ensuite chaque photo, une par une." },
  { t: "Avec toute l'école", d: "Les photos des autres élèves la rejoignent sur la planche, dans l'ordre des noms." },
  { t: "Imprimée au vrai format", d: "3,5 × 4,5 cm, avec la feuille de distribution pour remettre à chacun les siennes." },
];
// 5 × 6 comme la vraie feuille A4 : deux photos par élève. La grande est au centre.
const TILES = [2, 2, 4, 4, 6, 6, 5, 5, 9, 9, 3, 3, 1, 1, 10, 10, 7, 7, 8, 8, 12, 12, 11, 11, 13, 13, 14, 14, 15, 15];

/** Le défilement recule d'un seul visage jusqu'à la planche entière. */
export default function Zoom() {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { sheet.current!.style.setProperty("--p", "1"); return; }
    let raf = 0;
    const draw = () => {
      raf = 0;
      const r = box.current!.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
      sheet.current!.style.setProperty("--p", p.toFixed(4));
      setStep(p < 0.3 ? 0 : p < 0.72 ? 1 : 2);
    };
    const on = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section id="etapes" ref={box} className="zoom" aria-label="Comment ça marche">
      <div className="zoom-pin">
        <ol className="zoom-text">
          {STEPS.map((s, i) => (
            <li key={s.t} data-on={i === step || undefined}>
              <h2>{s.t}</h2>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
        <div className="zoom-stage" aria-hidden="true">
          <div ref={sheet} className="zoom-sheet">
            {TILES.map((n, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={i === 12 ? "/photos/grand.webp" : id(n)} alt="" width={280} height={360} loading="lazy" decoding="async"
                style={{ "--d": i === 12 ? -1 : 0.05 + ((i * 7) % 30) * 0.012 } as React.CSSProperties} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
