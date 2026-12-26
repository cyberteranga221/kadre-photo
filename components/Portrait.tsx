/** Portraits dessinés, au format 35 × 45. Trois personnes, et les défauts à éviter. */
type Who = "awa" | "omar" | "fatou";
const SKIN: Record<Who, [string, string, string]> = { // teint, ombre, lèvres
  awa: ["#8d573a", "#74432b", "#6e2f2a"],
  omar: ["#6f412a", "#58311f", "#4f2620"],
  fatou: ["#a06a47", "#865437", "#8a3d38"],
};

export default function Portrait({ who = "awa", fault, bg = "#e3e9f6", className }: { who?: Who; fault?: "lunettes" | "ombre" | "penche"; bg?: string; className?: string }) {
  const [skin, shade, lips] = SKIN[who];
  return (
    <svg viewBox="0 0 350 450" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="350" height="450" fill={bg} />
      <g transform={fault === "penche" ? "rotate(-17 175 330)" : undefined}>
        {/* Cheveux derrière */}
        {who === "awa" ? <path d="M88 178C80 92 122 48 175 48s95 44 87 130c-2 30 2 74 8 108-26 14-52 8-52 8h-86s-26 6-52-8c6-34 10-78 8-108z" fill="#1a1312" /> : null}
        {who === "fatou" ? <path d="M175 38c-66 0-102 48-100 118 1 40-4 92-22 138 34 40 78 52 122 52s88-12 122-52c-18-46-23-98-22-138 2-70-34-118-100-118z" fill="#1c3faa" /> : null}
        {/* Buste */}
        {who === "awa" ? <path d="M22 450c4-62 40-92 104-104l49 22 49-22c64 12 100 42 104 104z" fill="#d9912b" /> : null}
        {fault === "penche" ? <path d="M16 448h318v120H16z" fill="#11182b" /> : null}
        {who === "omar" ? <path d="M16 450c4-66 42-94 106-106h106c64 12 102 40 106 106z" fill="#11182b" /> : null}
        {who === "fatou" ? <path d="M22 450c4-58 36-88 96-100h114c60 12 92 42 96 100z" fill="#152f82" /> : null}
        {/* Cou */}
        {who !== "fatou" ? <><path d="M136 262h78v76c0 24-18 42-39 42s-39-18-39-42z" fill={skin} /><path d="M136 268h78v26c-14 18-26 24-39 24s-25-6-39-24z" fill={shade} /></> : null}
        {who === "omar" ? <><path d="M122 342l53 62 53-62 18 12-34 78-37-34-37 34-34-78z" fill="#fff" /><path d="M175 404l-37 46h74z" fill="#e8ecf5" /></> : null}
        {/* Oreilles et visage */}
        {who !== "fatou" ? <><ellipse cx="97" cy="192" rx="13" ry="23" fill={shade} /><ellipse cx="253" cy="192" rx="13" ry="23" fill={shade} /></> : null}
        <path d="M97 168c0-62 32-94 78-94s78 32 78 94c0 66-34 122-78 122s-78-56-78-122z" fill={skin} />
        {/* Volume : un seul côté dans l'ombre */}
        <path d="M253 168c0 66-34 122-78 122 34-22 56-66 56-122 0-34-6-60-18-78 26 14 40 42 40 78z" fill={shade} opacity={fault === "ombre" ? 0 : 0.55} />
        {/* Sourcils, yeux, nez, bouche */}
        <path d="M122 164c10-9 26-10 38-4M190 160c12-6 28-5 38 4" stroke="#1a1312" strokeWidth={who === "omar" ? 7.5 : 5.500} strokeLinecap="round" fill="none" />
        <path d="M124 188c8-11 26-12 35 0-9 8-26 8-35 0zM191 188c9-12 27-11 35 0-9 8-26 8-35 0z" fill="#fff" />
        <circle cx="142" cy="187" r="7.500" fill="#22130d" /><circle cx="208" cy="187" r="7.500" fill="#22130d" />
        <circle cx="144.500" cy="184.500" r="2" fill="#fff" /><circle cx="210.500" cy="184.500" r="2" fill="#fff" />
        <path d="M123 188c9-12 27-13 37 0M190 188c10-13 28-12 37 0" stroke="#1a1312" strokeWidth="3.500" strokeLinecap="round" fill="none" />
        <path d="M168 192c-1 14-9 24-11 32 2 7 11 6 18 6s16 1 18-6" stroke={shade} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M148 251c10-7 20-8 27-4 7-4 17-3 27 4-8 11-17 15-27 15s-19-4-27-15z" fill={lips} />
        <path d="M148 251c18 5 36 5 54 0" stroke="#2f1512" strokeWidth="2.500" strokeLinecap="round" fill="none" opacity=".7" />
        {/* Cheveux devant */}
        {who === "awa" ? <path d="M94 176c-6-70 28-112 81-112s87 42 81 112c-8-34-22-58-44-72-26 16-60 20-86 14-16 12-26 32-32 58z" fill="#1a1312" /> : null}
        {who === "omar" ? <path d="M95 160c-6-66 28-98 80-98s86 32 80 98c-5-22-10-36-22-46-34-10-82-10-116 0-12 10-17 24-22 46z" fill="#120d0c" /> : null}
        {who === "omar" ? <path d="M104 216c4 46 34 80 71 80s67-34 71-80c-8 22-18 34-32 38-10-16-68-16-78 0-14-4-24-16-32-38z" fill="#120d0c" opacity=".42" /> : null}
        {who === "fatou" ? <><path d="M92 180c-6-74 26-120 83-120s89 46 83 120c-4-52-28-90-83-90s-79 38-83 90z" fill="#2a50c4" /><path d="M93 176c0 70 32 124 82 124s82-54 82-124c22 60 20 132-20 180-34 22-90 22-124 0-40-48-42-120-20-180z" fill="#1c3faa" /><path d="M112 352c20-14 40-34 63-34s70 26 80 60" stroke="#152f82" strokeWidth="5" fill="none" strokeLinecap="round" /></> : null}
        {who === "awa" ? <><circle cx="97" cy="222" r="5.500" fill="#f2c14e" /><circle cx="253" cy="222" r="5.500" fill="#f2c14e" /></> : null}
        {fault === "lunettes" ? <><path d="M104 168h66l-4 34c-4 20-50 20-56 0zM180 168h66l-6 34c-6 20-52 20-56 0z" fill="#0c1020" /><path d="M116 176l20 0-12 24zM192 176l20 0-12 24z" fill="#fff" opacity=".14" /><path d="M94 172h162M168 178h14" stroke="#0c1020" strokeWidth="7" strokeLinecap="round" /></> : null}
      </g>
      {fault === "ombre" ? (
        <>
          <defs><linearGradient id="ombre" x1="0" x2="1"><stop offset=".38" stopColor="#0b0f1d" stopOpacity="0" /><stop offset=".62" stopColor="#0b0f1d" stopOpacity=".82" /></linearGradient></defs>
          <rect width="350" height="450" fill="url(#ombre)" />
        </>
      ) : null}
    </svg>
  );
}
