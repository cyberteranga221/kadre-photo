import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { hit, ipHash, json, rateLimited, safeEqual, sameOrigin } from "@/lib/security";
import { sessionCookie, signSession } from "@/lib/session";
import { getSecrets } from "@/lib/secrets";

export const runtime = "nodejs";

export async function GET() {
  const [a] = await sql`select 1 from kadre.admin where id = 1`;
  return json({ needsSetup: !a });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Requête refusée." }, 403);
  const key = await ipHash(req);
  if (await rateLimited("setup_fail", key, 5, 30)) return json({ error: "Trop de tentatives." }, 429);
  const { code, password } = await req.json().catch(() => ({}));
  const expected = (await getSecrets()).setup_code;
  if (!expected || typeof code !== "string" || !safeEqual(code.trim().toUpperCase(), expected)) {
    await hit("setup_fail", key);
    return json({ error: "Code d'installation incorrect." }, 401);
  }
  if (typeof password !== "string" || password.length < 10 || password.length > 128)
    return json({ error: "Le mot de passe doit contenir au moins 10 caractères." }, 422);
  const hash = await bcrypt.hash(password, 12);
  const res = await sql`insert into kadre.admin (id, password_hash) values (1, ${hash}) on conflict (id) do nothing returning id`;
  if (!res.length) return json({ error: "Le compte administrateur existe déjà." }, 409);
  const token = await signSession();
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookie(token), "Cache-Control": "no-store" },
  });
}
