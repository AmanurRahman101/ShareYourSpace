import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { savedSpaces, spaces } from "@/db/schema";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { generateId } from "@/lib/utils";

const toggleSavedSchema = z.object({
  spaceId: z.string().trim().min(1, "spaceId is required"),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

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
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const parsed = await parseBody(request, toggleSavedSchema);
  if (parsed.error) return parsed.error;

  const { spaceId } = parsed.data;

  const [targetSpace] = await db
    .select({ id: spaces.id })
    .from(spaces)
    .where(eq(spaces.id, spaceId))
    .limit(1);

  if (!targetSpace) {
    return jsonError("Commercial space not found.", 404);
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
