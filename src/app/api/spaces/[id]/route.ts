import { NextResponse } from "next/server";
import { and, eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { leadUnlocks, spaces, users } from "@/db/schema";
import { jsonError, requireUser } from "@/modules/auth/guards";
import { getCurrentUser } from "@/modules/auth/session";
import { safeJsonParse } from "@/lib/utils";
import { maskBangladeshPhone } from "@/modules/monetization/bd-model";

const ADMIN_ONLY_SPACE_KEYS = new Set([
  "verificationStatus",
  "verificationNotes",
  "boostTier",
  "fireNocVerified",
  "difeCompliant",
  "verifiedBy",
  "verifiedAt",
]);

const patchSpaceSchema = z.object({
  status: z.enum(["ACTIVE", "UNDER_OFFER", "LEASED", "SOLD", "ARCHIVED"]).optional(),
  priceAmountBdt: z.number().finite().positive().optional(),
  availableAreaSqft: z.number().int().min(0).optional(),
  negotiable: z.boolean().optional(),
  mandateType: z.enum(["OPEN", "MANAGED_BROKERAGE", "MANAGED_FLEX"]).optional(),
  verificationStatus: z
    .enum(["UNVERIFIED", "PENDING_AUDIT", "VERIFIED", "REJECTED"])
    .optional(),
  verificationNotes: z.string().trim().max(1000).nullable().optional(),
  boostTier: z.enum(["STANDARD", "FEATURED", "SIGNATURE"]).optional(),
  fireNocVerified: z.boolean().optional(),
  difeCompliant: z.boolean().optional(),
});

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
      return jsonError("Commercial space not found.", 404);
    }

    const currentUser = await getCurrentUser();
    if (row.space.status === "ARCHIVED") {
      if (
        !currentUser ||
        (currentUser.role !== "ADMIN" && currentUser.id !== row.space.ownerId)
      ) {
        return jsonError("Commercial space not found.", 404);
      }
    }

    let contactUnlocked = Boolean(
      currentUser &&
        (currentUser.id === row.space.ownerId || currentUser.role === "ADMIN")
    );
    if (!contactUnlocked && currentUser) {
      const [unlock] = await db
        .select({ id: leadUnlocks.id })
        .from(leadUnlocks)
        .where(
          and(
            eq(leadUnlocks.userId, currentUser.id),
            eq(leadUnlocks.spaceId, row.space.id)
          )
        )
        .limit(1);
      contactUnlocked = Boolean(unlock);
    }

    // Increment view counter
    await db
      .update(spaces)
      .set({ viewsCount: sql`${spaces.viewsCount} + 1` })
      .where(eq(spaces.id, row.space.id));

    return NextResponse.json({
      space: {
        ...row.space,
        amenities: safeJsonParse<string[]>(row.space.amenitiesJson, []),
        floorUnits: safeJsonParse(row.space.floorUnitsJson, []),
        gallery: safeJsonParse<string[]>(row.space.galleryJson, [
          row.space.heroImage,
        ]),
        documents: safeJsonParse(row.space.documentsJson, []),
        contactUnlocked,
        owner: row.owner
          ? {
              ...row.owner,
              phone: contactUnlocked
                ? row.owner.phone
                : maskBangladeshPhone(row.owner.phone),
            }
          : null,
      },
    });
  } catch (err) {
    console.error("GET /api/spaces/[id] error:", err);
    return jsonError("Failed to load space.", 500);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.error) return auth.error;
    const user = auth.user;

    const { id } = await context.params;
    const [existing] = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, id))
      .limit(1);
    if (!existing) {
      return jsonError("Commercial space not found.", 404);
    }

    if (existing.ownerId !== user.id && user.role !== "ADMIN") {
      return jsonError("Forbidden: you cannot modify this listing.", 403);
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonError("Invalid JSON request body.", 400);
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return jsonError("Request body must be a JSON object.", 400);
    }

    const bodyRecord = rawBody as Record<string, unknown>;
    if (user.role !== "ADMIN") {
      for (const key of Object.keys(bodyRecord)) {
        if (ADMIN_ONLY_SPACE_KEYS.has(key) && bodyRecord[key] !== undefined) {
          return jsonError(
            "Admin privileges required to modify verification or boost fields.",
            403
          );
        }
      }
    }

    const parsed = patchSpaceSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid space update payload.",
        400,
        {
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        }
      );
    }

    const data = parsed.data;
    if (
      data.availableAreaSqft !== undefined &&
      data.availableAreaSqft > existing.totalAreaSqft
    ) {
      return jsonError(
        `Available area cannot exceed total area (${existing.totalAreaSqft} sqft).`,
        400
      );
    }

    const now = new Date().toISOString();
    const updates: Record<string, unknown> = {};

    if (data.status !== undefined) updates.status = data.status;
    if (data.priceAmountBdt !== undefined)
      updates.priceAmountBdt = data.priceAmountBdt;
    if (data.availableAreaSqft !== undefined)
      updates.availableAreaSqft = data.availableAreaSqft;
    if (data.negotiable !== undefined) updates.negotiable = data.negotiable;
    if (data.mandateType !== undefined) updates.mandateType = data.mandateType;

    if (user.role === "ADMIN") {
      if (data.verificationStatus !== undefined) {
        updates.verificationStatus = data.verificationStatus;
        if (
          data.verificationStatus === "VERIFIED" ||
          data.verificationStatus === "REJECTED"
        ) {
          updates.verifiedBy = user.id;
          updates.verifiedAt = now;
        }
      }
      if (data.verificationNotes !== undefined)
        updates.verificationNotes = data.verificationNotes;
      if (data.boostTier !== undefined) updates.boostTier = data.boostTier;
      if (data.fireNocVerified !== undefined)
        updates.fireNocVerified = data.fireNocVerified;
      if (data.difeCompliant !== undefined)
        updates.difeCompliant = data.difeCompliant;
    }

    if (Object.keys(updates).length === 0) {
      return jsonError("No valid fields provided to update.", 400);
    }

    updates.updatedAt = now;

    await db.update(spaces).set(updates).where(eq(spaces.id, id));
    const [updated] = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, id))
      .limit(1);

    return NextResponse.json({ space: updated });
  } catch (err) {
    console.error("PATCH /api/spaces/[id] error:", err);
    return jsonError("Update failed.", 500);
  }
}
