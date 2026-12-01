import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserRecord } from "@/db/schema";

const SESSION_COOKIE = "sys_session";
const SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || "shareyourspace-bd-flagship-secret-2026-x9k2"
);

export type PublicUser = Omit<UserRecord, "passwordHash">;

export function toPublicUser(u: UserRecord): PublicUser {
  const { passwordHash: _omit, ...rest } = u;
  return rest;
}

export async function signSessionToken(userId: string, role: string): Promise<string> {
  return new SignJWT({ sub: userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(SECRET);
}

export async function setSessionCookie(userId: string, role: string): Promise<void> {
  const token = await signSessionToken(userId, role);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, SECRET);
    const userId = payload.sub;
    if (!userId) return null;
    const [found] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return found ? toPublicUser(found) : null;
  } catch {
    return null;
  }
}
