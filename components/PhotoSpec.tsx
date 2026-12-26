/** Dessin coté de la photo d'identité : 35 × 45 mm, visage cadré. */
export default function PhotoSpec({ className = "" }: { className?: string }) {
  const Photo = ({ x }: { x: number }) => (
    <g transform={`translate(${x} 0)`}>
      <rect width="140" height="180" fill="#dfe6f7" />
      <path d="M8 180c4-34 27-46 47-49h30c20 3 43 15 47 49z" fill="#11182b" />
      <path d="M55 131c4 13 26 13 30 0v-22H55z" fill="#7a4a30" />
      <path d="M58 131l12 14 12-14 8 3-20 28-20-28z" fill="#fff" />
      <ellipse cx="70" cy="82" rx="30.5" ry="37" fill="#8f5a3b" />
      <path d="M100.5 82c0 20-14 37-30.5 37 10-6 17-20 17-41 0-9-1-16-4-22l12 6c3 6 4 12 4 20z" fill="#7a4a30" />
      <path d="M39 80c-5-32 9-49 31-49s36 17 31 49c-3-13-8-19-15-22-10 4-24 4-34-1-7 4-11 11-13 23z" fill="#17110e" />
    </g>
  );
  return (
    <svg viewBox="0 0 400 260" className={className} role="img" aria-label="Deux photos d'identité de 35 millimètres sur 45 millimètres">
      <g transform="translate(24 20)"><Photo x={0} /><Photo x={152} /></g>
      <g fill="none" stroke="#fff" strokeWidth="1.5">
        <path d="M24 214v14M164 214v14M24 221h140" />
        <path d="M330 20h14M330 200h14M337 20v180" />
        <path d="M24 57h10M130 57h34M24 140h10M130 140h34" strokeDasharray="3 4" opacity=".55" />
      </g>
      <g fill="#fff" fontSize="15" fontWeight="650" fontFamily="inherit">
        <text x="94" y="246" textAnchor="middle">35 mm</text>
        <text x="348" y="115">45 mm</text>
      </g>
    </svg>
  );
}
