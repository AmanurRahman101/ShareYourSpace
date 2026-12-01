import { NextResponse } from "next/server";
import { eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { spaces, users } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { safeJsonParse } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const [row] = await db
      .select({
        space: spaces,
        owner: {
          id: users.id,
          name: users.name,
          companyName: users.companyName,
          role: users.role,
          phone: users.phone,
          email: users.email,
          nidVerified: users.nidVerified,
          avatarColor: users.avatarColor,
          subscriptionTier: users.subscriptionTier,
          bio: users.bio,
        },
      })
      .from(spaces)
      .leftJoin(users, eq(spaces.ownerId, users.id))
      .where(or(eq(spaces.id, id), eq(spaces.slug, id)))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "Commercial space not found." }, { status: 404 });
    }

    // Increment view counter asynchronously
    await db
      .update(spaces)
      .set({ viewsCount: sql`${spaces.viewsCount} + 1` })
      .where(eq(spaces.id, row.space.id));

    return NextResponse.json({
      space: {
        ...row.space,
        amenities: safeJsonParse<string[]>(row.space.amenitiesJson, []),
        floorUnits: safeJsonParse(row.space.floorUnitsJson, []),
        gallery: safeJsonParse<string[]>(row.space.galleryJson, [row.space.heroImage]),
        documents: safeJsonParse(row.space.documentsJson, []),
        owner: row.owner,
      },
    });
  } catch (err) {
    console.error("GET /api/spaces/[id] error:", err);
    return NextResponse.json({ error: "Failed to load space." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await context.params;
    const [existing] = await db.select().from(spaces).where(eq(spaces.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: "Space not found" }, { status: 404 });

    if (existing.ownerId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    const allowedOwnerFields = ["status", "priceAmountBdt", "availableAreaSqft", "negotiable"];
    const allowedAdminFields = ["verificationStatus", "verificationNotes", "boostTier", "fireNocVerified", "difeCompliant"];

    for (const k of allowedOwnerFields) {
      if (body[k] !== undefined) updates[k] = body[k];
    }
    if (user.role === "ADMIN") {
      for (const k of allowedAdminFields) {
        if (body[k] !== undefined) updates[k] = body[k];
      }
    }

    await db.update(spaces).set(updates).where(eq(spaces.id, id));
    const [updated] = await db.select().from(spaces).where(eq(spaces.id, id)).limit(1);
    return NextResponse.json({ space: updated });
  } catch (err) {
    console.error("PATCH /api/spaces/[id] error:", err);
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}
