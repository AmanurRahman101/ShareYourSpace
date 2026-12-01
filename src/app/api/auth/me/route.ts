import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { savedSpaces } from "@/db/schema";
import { clearSessionCookie, getCurrentUser } from "@/modules/auth/session";
import { SESSION_COOKIE } from "@/modules/auth/jwt";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    const store = await cookies();
    if (store.get(SESSION_COOKIE)?.value) {
      await clearSessionCookie();
    }
    return NextResponse.json({ user: null, savedIds: [] });
  }
  const saved = await db
    .select({ spaceId: savedSpaces.spaceId })
    .from(savedSpaces)
    .where(eq(savedSpaces.userId, user.id));

  return NextResponse.json({
    user,
    savedIds: saved.map((s) => s.spaceId),
  });
}
