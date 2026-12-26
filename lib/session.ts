import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { getSecrets } from "./secrets";
import { COOKIE } from "./cookie";

const MAX_AGE = 60 * 60 * 12; // 12 h

async function key() {
  return new TextEncoder().encode((await getSecrets()).session_secret);
}

export async function signSession() {
  return new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("admin")
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(await key());
}

export async function verifySession(token: string | undefined | null) {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, await key(), { algorithms: ["HS256"] });
    return payload.sub === "admin" && payload.role === "admin";
  } catch {
    return false;
  }
}

export function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${secure}`;
}

export function clearCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export function readCookie(req: Request) {
  const c = req.headers.get("cookie") || "";
  const m = c.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  return m ? m[1] : null;
}

/** Vérification complète de la session (signature + expiration). */
export async function isAdmin(req: Request) {
  return verifySession(readCookie(req));
}
