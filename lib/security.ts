import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { sql } from "./db";
import { getSecrets } from "./secrets";

export function clientIp(req: Request): string {
  const xf = req.headers.get("x-forwarded-for") || "";
  return xf.split(",")[0].trim() || req.headers.get("x-real-ip") || "0.0.0.0";
}

export async function ipHash(req: Request): Promise<string> {
  const { ip_salt } = await getSecrets();
  return createHash("sha256")
    .update(ip_salt + clientIp(req))
    .digest("hex")
    .slice(0, 32);
}

/** Compte les évènements récents ; renvoie true si la limite est dépassée. */
export async function rateLimited(kind: string, key: string, max: number, windowMin: number) {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from kadre.rate_events
    where kind = ${kind} and key = ${key}
      and created_at > now() - make_interval(mins => ${windowMin})`;
  return r.n >= max;
}

export async function hit(kind: string, key: string) {
  await sql`insert into kadre.rate_events (kind, key) values (${kind}, ${key})`;
  // ménage léger
  if (Math.random() < 0.02) await sql`delete from kadre.rate_events where created_at < now() - interval '2 days'`;
}

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Bloque les requêtes de modification venant d'un autre site (CSRF). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // requêtes same-origin de certains navigateurs
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
