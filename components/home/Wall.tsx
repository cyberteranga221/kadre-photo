/** Mur de photos d'identité qui défile, en décor. */
export const id = (n: number) => `/photos/id-${n}.webp`;
const COLS = [[1, 6, 9, 11, 2], [5, 4, 15, 8, 3], [7, 12, 14, 1, 10], [2, 13, 6, 5, 9], [8, 3, 11, 4, 7], [10, 15, 2, 14, 12]];

export default function Wall({ className = "", cols = 6 }: { className?: string; cols?: number }) {
  return (
    <div aria-hidden="true" className={`wall ${className}`}>
      <div className="wall-in">
        {COLS.slice(0, cols).map((c, i) => (
          <div key={i} className="wall-col" style={{ animationDuration: `${46 + (i % 3) * 11}s`, animationDirection: i % 2 ? "reverse" : "normal" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {[...c, ...c].map((n, k) => <img key={k} src={id(n)} alt="" width={280} height={360} decoding="async" />)}
          </div>
        ))}
      </div>
    </div>
  );
}
