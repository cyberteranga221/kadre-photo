import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req))) return new Response("Non autorisé", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Invalide", { status: 400 });
  const [f] = await sql<{ mime: string; bytes: Buffer }[]>`select mime, bytes from kadre.files where id = ${id}`;
  if (!f) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(f.bytes), {
    headers: { "Content-Type": f.mime, "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff" },
  });
}
