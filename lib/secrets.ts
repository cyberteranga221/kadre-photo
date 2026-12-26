import "server-only";
import { sql } from "./db";

type Secrets = { session_secret: string; ip_salt: string; setup_code: string };
let cache: { v: Secrets; at: number } | null = null;

/** Les clés sont générées dans la base (jamais dans le code ni dans les variables d'environnement). */
export async function getSecrets(): Promise<Secrets> {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.v;
  const [s] = await sql<Secrets[]>`select session_secret, ip_salt, setup_code from kadre.secrets where id = 1`;
  if (!s || s.session_secret.length < 32) throw new Error("Clés manquantes");
  cache = { v: s, at: Date.now() };
  return s;
}
