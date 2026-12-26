import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { hit, ipHash, json, rateLimited, sameOrigin } from "@/lib/security";
import { sessionCookie, signSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Requête refusée." }, 403);
  const key = await ipHash(req);
  if (await rateLimited("login_fail", key, 6, 15))
    return json({ error: "Trop de tentatives. Réessaie dans 15 minutes." }, 429);
  const { password } = await req.json().catch(() => ({ password: "" }));
  const [a] = await sql<{ password_hash: string }[]>`select password_hash from kadre.admin where id = 1`;
  if (!a) return json({ error: "Aucun compte administrateur.", setup: true }, 404);
  const ok = typeof password === "string" && password.length <= 200 && (await bcrypt.compare(password, a.password_hash));
  if (!ok) {
    await hit("login_fail", key);
    return json({ error: "Mot de passe incorrect." }, 401);
  }
  const token = await signSession();
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookie(token), "Cache-Control": "no-store" },
  });
}
