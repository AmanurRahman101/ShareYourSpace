import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { savedSpaces, spaces } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { generateId } from "@/lib/utils";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ saved: [] });

  const rows = await db
    .select({
      savedId: savedSpaces.id,
      space: spaces,
    })
    .from(savedSpaces)
    .innerJoin(spaces, eq(savedSpaces.spaceId, spaces.id))
    .where(eq(savedSpaces.userId, user.id));

  return NextResponse.json({ saved: rows.map((r) => r.space) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to save spaces." }, { status: 401 });
  }

  const { spaceId } = await request.json();
  if (!spaceId) {
    return NextResponse.json({ error: "spaceId is required" }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(savedSpaces)
    .where(and(eq(savedSpaces.userId, user.id), eq(savedSpaces.spaceId, spaceId)))
    .limit(1);

  if (existing) {
    await db.delete(savedSpaces).where(eq(savedSpaces.id, existing.id));
    return NextResponse.json({ saved: false });
  }

  await db.insert(savedSpaces).values({
    id: generateId("sav"),
    userId: user.id,
    spaceId,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({ saved: true });
}
