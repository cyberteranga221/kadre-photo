export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="pm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0e6b5c" />
          <stop offset="1" stopColor="#22a58b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#pm-g)" />
      <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round">
        <path d="M17 25v-8h8M47 25v-8h-8M17 39v8h8M47 39v8h-8" />
      </g>
      <circle cx="32" cy="29" r="6" fill="#f2a93b" />
      <path d="M22 45c1.5-6 5.5-9 10-9s8.5 3 10 9" fill="#f2a93b" />
    </svg>
  );
}

export function Logo({ sub, light = false }: { sub?: string; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-tight">
        <div className={`whitespace-nowrap text-[1.15rem] font-extrabold tracking-tight ${light ? "text-white" : ""}`}>
          Photo <span className="text-sun">Ma</span>
        </div>
        {sub ? <div className={`text-xs ${light ? "text-white/55" : "text-muted"}`}>{sub}</div> : null}
      </div>
    </div>
  );
}
