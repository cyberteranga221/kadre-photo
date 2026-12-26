import Shell, { Banner, Card } from "@/components/Shell";
import SchoolCode from "@/components/SchoolCode";

export default function NotFound() {
  return (
    <Shell>
      <Banner title="Ce lien ne correspond à aucune école">Vérifiez le lien reçu, ou entrez le code de votre école.</Banner>
      <Card><SchoolCode /></Card>
    </Shell>
  );
}
