import { Logo } from "./Logo";

/** Page de connexion ou d'installation de l'espace admin. */
export default function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-brand px-4 py-10">
      <div className="w-full max-w-md">
        <Logo invert />
        <div className="animate-page mt-6 rounded-2xl bg-white p-6 shadow-2xl sm:p-7">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{sub}</p>
          {children}
        </div>
      </div>
    </main>
  );
}
