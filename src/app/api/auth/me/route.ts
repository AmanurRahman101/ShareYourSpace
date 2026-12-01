import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { savedSpaces } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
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
