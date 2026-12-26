import Shell from "@/components/Shell";
import SchoolCode from "@/components/SchoolCode";

export default function NotFound() {
  return (
    <Shell>
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Ce lien ne correspond à aucune école</h1>
        <p className="mb-8 mt-3 text-muted">Vérifiez le lien reçu, ou entrez le code de votre école.</p>
        <SchoolCode />
      </div>
    </Shell>
  );
}
