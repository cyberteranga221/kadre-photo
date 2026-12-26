import Shell, { Banner, Card } from "@/components/Shell";

export default function Loading() {
  return <Shell><Banner title="Photo d'identité urgente">Vos photos imprimées sans vous déplacer.</Banner><Card><div className="skeleton h-96 rounded-xl" /></Card></Shell>;
}
