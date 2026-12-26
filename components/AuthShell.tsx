import Backdrop from "./Backdrop";
import { LogoMark } from "./Logo";

/** Écran sombre animé avec une carte centrale (connexion, installation). */
export default function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-night px-4 py-10">
      <Backdrop />
      <div className="animate-rise relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <div className="animate-float"><LogoMark size={56} /></div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-white/55">{sub}</p>
        </div>
        <div className="panel p-6">{children}</div>
      </div>
    </main>
  );
}
