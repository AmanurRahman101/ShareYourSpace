import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserRecord } from "@/db/schema";
import {
  AuthConfigError,
  SESSION_COOKIE,
  signSessionJwt,
  verifySessionJwt,
} from "./jwt";

export type PublicUser = Omit<UserRecord, "passwordHash" | "tokenVersion">;

export function toPublicUser(u: UserRecord): PublicUser {
  const { passwordHash: _omitHash, tokenVersion: _omitVersion, ...rest } = u;
  return rest;
}

export async function signSessionToken(
  userId: string,
  role: string,
  tokenVersion = 1
): Promise<string> {
  return signSessionJwt({ sub: userId, role, tokenVersion });
}

export async function setSessionCookie(
  userId: string,
  role: string,
  tokenVersion = 1
): Promise<void> {
  const token = await signSessionToken(userId, role, tokenVersion);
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
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const payload = await verifySessionJwt(token);
    if (!payload) return null;

    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!found) return null;
    if (found.status !== "ACTIVE") return null;
    if (found.tokenVersion !== payload.tokenVersion) return null;

    return toPublicUser(found);
  } catch (err) {
    if (err instanceof AuthConfigError) {
      throw err;
    }
    return null;
  }
}
