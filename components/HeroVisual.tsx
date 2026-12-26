/** Illustration animée : une photo d'identité scannée, entourée de puces flottantes. */
function Portrait({ tone = "a" }: { tone?: "a" | "b" | "c" }) {
  const bg = { a: ["#dbeee8", "#b9ddd2"], b: ["#fbe7c6", "#f5d29a"], c: ["#e3e7f5", "#c9d0ea"] }[tone];
  const skin = { a: "#8a5a3c", b: "#6b4329", c: "#a0694a" }[tone];
  return (
    <svg viewBox="0 0 35 45" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`bg-${tone}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bg[0]} />
          <stop offset="1" stopColor={bg[1]} />
        </linearGradient>
      </defs>
      <rect width="35" height="45" fill={`url(#bg-${tone})`} />
      <path d="M4 45c1.2-8 6.5-12 13.5-12S29.8 37 31 45z" fill="#123a33" />
      <path d="M14.5 30h6v4.5c-1 1.2-5 1.2-6 0z" fill={skin} />
      <ellipse cx="17.5" cy="20" rx="7" ry="8.6" fill={skin} />
      <path d="M10.4 18.5c0-6 3.2-8.8 7.1-8.8s7.1 2.8 7.1 8.8c-1.6-3-3.9-4.2-7.1-4.2s-5.5 1.2-7.1 4.2z" fill="#1d1410" />
    </svg>
  );
}

export default function HeroVisual({ price }: { price: string | null }) {
  return (
    <div className="relative mx-auto h-[360px] w-full max-w-[380px] sm:h-[420px]">
      {/* Cartes arrière */}
      <div className="animate-float-slow absolute left-2 top-10 w-[42%] -rotate-[9deg] overflow-hidden rounded-2xl border-[5px] border-white/90 shadow-2xl shadow-black/40">
        <div className="aspect-[35/45]"><Portrait tone="b" /></div>
      </div>
      <div className="animate-float-slower absolute right-2 top-16 w-[42%] rotate-[8deg] overflow-hidden rounded-2xl border-[5px] border-white/90 shadow-2xl shadow-black/40">
        <div className="aspect-[35/45]"><Portrait tone="c" /></div>
      </div>

      {/* Carte principale avec scan */}
      <div className="animate-float absolute left-1/2 top-2 w-[54%] -translate-x-1/2">
        <div className="relative overflow-hidden rounded-[1.4rem] border-[6px] border-white shadow-[0_40px_80px_-20px_rgba(0,0,0,.6)]">
          <div className="aspect-[35/45]"><Portrait tone="a" /></div>
          <div className="scan-line" />
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 35 45" aria-hidden="true">
            <g fill="none" stroke="#f2a93b" strokeWidth=".7" strokeLinecap="round">
              <path d="M9 11V8.5h2.5M26 11V8.5h-2.5M9 29v2.5h2.5M26 29v2.5h-2.5" />
            </g>
          </svg>
        </div>
        <div className="animate-pop absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand shadow-lg" style={{ animationDelay: ".9s" }}>
          <span className="grid h-4 w-4 place-items-center rounded-full bg-brand text-[10px] text-white">✓</span>
          Visage cadré
        </div>
      </div>

      {/* Puces flottantes */}
      <div className="animate-float-slower absolute bottom-6 left-0 flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 p-2.5 pr-4 text-white backdrop-blur-xl">
        <span className={`grid h-9 w-9 place-items-center rounded-xl text-sm font-black ${price ? "bg-wave text-[#06283d]" : "bg-brand text-white"}`}>{price ? "W" : "✓"}</span>
        <div className="leading-tight">
          <div className="text-[11px] text-white/60">{price ? "Paiement Wave" : "Paiement"}</div>
          <div className="text-sm font-bold">{price ? `${price} ✓` : "Déjà réglé"}</div>
        </div>
      </div>
      <div className="animate-float-slow absolute bottom-0 right-0 flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 p-2.5 pr-4 text-white backdrop-blur-xl">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-sun text-[#3a2604]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6z" /></svg>
        </span>
        <div className="leading-tight">
          <div className="text-[11px] text-white/60">Format officiel</div>
          <div className="text-sm font-bold">3,5 × 4,5 cm</div>
        </div>
      </div>
    </div>
  );
}
