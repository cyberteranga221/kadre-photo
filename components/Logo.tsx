export function LogoMark({ size = 34, invert = false }: { size?: number; invert?: boolean }) {
  const bg = invert ? "#fff" : "#1c3faa";
  const fg = invert ? "#1c3faa" : "#fff";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="12" fill={bg} />
      <path d="M14 23V12h9M50 23V12h-9M14 41v11h9M50 41v11h-9" fill="none" stroke={fg} strokeWidth="4" />
      <circle cx="32" cy="27" r="7.5" fill={fg} />
      <path d="M19 48c1-8 6-12 13-12s12 4 13 12z" fill={fg} />
    </svg>
  );
}

export function Logo({ invert = false }: { invert?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark invert={invert} />
      <span className={`text-xl font-extrabold tracking-tight ${invert ? "text-white" : "text-ink"}`}>SunuPhoto</span>
    </span>
  );
}
