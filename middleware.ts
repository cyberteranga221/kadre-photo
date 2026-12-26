import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/cookie";

// Premier filtre : sans cookie, on renvoie vers la connexion.
// La vérification cryptographique complète est faite dans chaque route /api/admin.
const OPEN = ["/admin/login", "/admin/setup", "/api/admin/login", "/api/admin/setup"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (OPEN.includes(pathname)) return NextResponse.next();
  if (req.cookies.get(COOKIE)?.value) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
