/** Fond sombre animé (halos lumineux + grille) utilisé par les en-têtes. */
export default function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="blob absolute -left-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-brand opacity-60 blur-[110px]" />
      <div className="blob blob-2 absolute -right-24 top-10 h-[24rem] w-[24rem] rounded-full bg-mint opacity-35 blur-[110px]" />
      <div className="blob blob-3 absolute bottom-[-12rem] left-1/3 h-[22rem] w-[22rem] rounded-full bg-sun opacity-25 blur-[120px]" />
      <div className="bg-grid absolute inset-0 opacity-[0.06]" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-night/40" />
    </div>
  );
}
