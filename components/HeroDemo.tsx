import { ICheck } from "./Icons";
import Portrait from "./Portrait";

/** Démonstration en boucle : photo prise au téléphone, visage cadré, tirages imprimés. Tout en CSS. */
export default function HeroDemo() {
  return (
    <div className="demo" role="img" aria-label="Une photo prise au téléphone est cadrée automatiquement, puis imprimée au format 35 sur 45 millimètres">
      <div className="demo-prints" aria-hidden="true">
        {(["awa", "awa"] as const).map((w, i) => (
          <div key={i} className={`demo-print demo-print-${i}`}><Portrait who={w} className="block h-full w-full" /></div>
        ))}
        <span className="demo-dim">35 × 45 mm</span>
      </div>
      <div className="demo-phone" aria-hidden="true">
        <div className="demo-screen">
          <div className="demo-shot"><Portrait who="awa" bg="#cfd9ee" className="block h-full w-full" /></div>
          <svg className="demo-guide" viewBox="0 0 35 45"><path d="M1.500 6.500V1.500H6.500M33.500 6.500V1.500H28.500M1.500 38.500v5H6.500M33.500 38.500v5H28.500" fill="none" stroke="#fff" strokeWidth=".7" strokeLinecap="round" /><ellipse cx="17.500" cy="19.500" rx="11.600" ry="15.600" fill="none" stroke="#fff" strokeWidth=".45" strokeDasharray="1.200 1" /></svg>
          <span className="demo-line" />
          <span className="demo-ok"><ICheck className="h-4 w-4" /> Visage cadré</span>
          <span className="demo-shutter" />
        </div>
      </div>
    </div>
  );
}
