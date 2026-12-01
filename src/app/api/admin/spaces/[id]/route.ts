import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, spaces } from "@/db/schema";
import { generateId } from "@/lib/utils";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";

const adminSpacePatchSchema = z.object({
  verificationStatus: z
    .enum(["UNVERIFIED", "PENDING_AUDIT", "VERIFIED", "REJECTED"])
    .optional(),
  verificationNotes: z.string().trim().max(1000).nullable().optional(),
  fireSafetyCertified: z.boolean().optional(),
  fireNocVerified: z.boolean().optional(),
  difeCompliant: z.boolean().optional(),
  boostTier: z.enum(["STANDARD", "FEATURED", "SIGNATURE"]).optional(),
  status: z
    .enum(["ACTIVE", "UNDER_OFFER", "LEASED", "SOLD", "ARCHIVED"])
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const admin = auth.user;

  const { id } = await context.params;
  if (!id || id.trim().length === 0) {
    return jsonError("Space id is required.", 400);
  }

  const parsed = await parseBody(request, adminSpacePatchSchema);
  if (parsed.error) return parsed.error;
  const body = parsed.data;

  const [existing] = await db
    .select()
    .from(spaces)
    .where(eq(spaces.id, id))
    .limit(1);
  if (!existing) {
    return jsonError("Commercial space not found.", 404);
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {};

  if (body.verificationStatus !== undefined) {
    patch.verificationStatus = body.verificationStatus;
    if (
      body.verificationStatus === "VERIFIED" ||
      body.verificationStatus === "REJECTED"
    ) {
      patch.verifiedBy = admin.id;
      patch.verifiedAt = now;
    }
  }
  if (body.verificationNotes !== undefined) {
    patch.verificationNotes = body.verificationNotes;
  }
  const fireFlag = body.fireSafetyCertified ?? body.fireNocVerified;
  if (fireFlag !== undefined) {
    patch.fireNocVerified = fireFlag;
  }
  if (body.difeCompliant !== undefined) {
    patch.difeCompliant = body.difeCompliant;
  }
  if (body.boostTier !== undefined) {
    patch.boostTier = body.boostTier;
  }
  if (body.status !== undefined) {
    patch.status = body.status;
  }

  if (Object.keys(patch).length === 0) {
    return jsonError("No space fields provided to update.", 400);
  }

  patch.updatedAt = now;

  const actionName =
    body.verificationStatus === "VERIFIED"
      ? "APPROVE_SPACE_AUDIT"
      : body.verificationStatus === "REJECTED"
      ? "REJECT_SPACE_AUDIT"
      : "UPDATE_SPACE";

  try {
    await db.transaction(async (tx) => {
      await tx.update(spaces).set(patch).where(eq(spaces.id, id));
      await tx.insert(adminAuditLogs).values({
        id: generateId("aud"),
        adminId: admin.id,
        action: actionName,
        targetType: "SPACE",
        targetId: id,
        detailsJson: JSON.stringify({
          ...patch,
          notes: body.verificationNotes ?? null,
        }),
        createdAt: now,
      });
    });

    const [updated] = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, id))
      .limit(1);

    return NextResponse.json({ ok: true, space: updated });
  } catch (err) {
    console.error("PATCH /api/admin/spaces/[id] error:", err);
    return jsonError("Failed to update commercial space.", 500);
  }
}
