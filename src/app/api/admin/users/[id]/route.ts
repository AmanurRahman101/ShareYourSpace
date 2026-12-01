import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, users } from "@/db/schema";
import { generateId } from "@/lib/utils";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";
import { toPublicUser } from "@/modules/auth/session";

const adminUserPatchSchema = z.object({
  role: z.enum(["BUYER", "SELLER", "BROKER", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  kycStatus: z
    .enum(["UNSUBMITTED", "PENDING", "VERIFIED", "REJECTED"])
    .optional(),
  kycNotes: z.string().trim().max(1000).nullable().optional(),
  nidVerified: z.boolean().optional(),
  subscriptionTier: z
    .enum(["FREE", "GROWTH_BROKER", "DEVELOPER_PRO"])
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
    return jsonError("User id is required.", 400);
  }

  const parsed = await parseBody(request, adminUserPatchSchema);
  if (parsed.error) return parsed.error;
  const body = parsed.data;

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!existing) {
    return jsonError("User account not found.", 404);
  }

  if (id === admin.id && body.role && body.role !== "ADMIN") {
    return jsonError("Administrators cannot demote their own role.", 403);
  }
  if (id === admin.id && body.status === "SUSPENDED") {
    return jsonError("Administrators cannot suspend their own account.", 403);
  }

  const removingAdminAccess =
    existing.role === "ADMIN" &&
    ((body.role !== undefined && body.role !== "ADMIN") ||
      body.status === "SUSPENDED");
  if (removingAdminAccess) {
    const allAdmins = await db
      .select()
      .from(users)
      .where(eq(users.role, "ADMIN"));
    const otherActiveAdmins = allAdmins.filter(
      (u) => u.status === "ACTIVE" && u.id !== existing.id
    );
    if (otherActiveAdmins.length === 0) {
      return jsonError(
        "Cannot demote or suspend the last remaining active administrator.",
        403
      );
    }
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {};

  if (body.nidVerified !== undefined) {
    patch.nidVerified = body.nidVerified;
    if (body.kycStatus === undefined) {
      patch.kycStatus = body.nidVerified ? "VERIFIED" : "UNSUBMITTED";
    }
  }
  if (body.kycStatus !== undefined) {
    patch.kycStatus = body.kycStatus;
    if (body.nidVerified === undefined) {
      patch.nidVerified = body.kycStatus === "VERIFIED";
    }
  }
  if (body.kycNotes !== undefined) {
    patch.kycNotes = body.kycNotes;
  }
  if (body.subscriptionTier !== undefined) {
    patch.subscriptionTier = body.subscriptionTier;
  }
  if (body.role !== undefined) {
    patch.role = body.role;
  }
  if (body.status !== undefined) {
    patch.status = body.status;
  }

  if (Object.keys(patch).length === 0) {
    return jsonError("No user fields provided to update.", 400);
  }

  if (
    (body.status !== undefined && body.status !== existing.status) ||
    (body.role !== undefined && body.role !== existing.role)
  ) {
    patch.tokenVersion = existing.tokenVersion + 1;
  }
  patch.updatedAt = now;

  const actionName =
    body.status === "SUSPENDED"
      ? "SUSPEND_USER"
      : body.status === "ACTIVE" && existing.status === "SUSPENDED"
      ? "REACTIVATE_USER"
      : body.kycStatus === "VERIFIED"
      ? "APPROVE_USER_KYC"
      : body.kycStatus === "REJECTED"
      ? "REJECT_USER_KYC"
      : "UPDATE_USER";

  try {
    await db.transaction(async (tx) => {
      await tx.update(users).set(patch).where(eq(users.id, id));
      await tx.insert(adminAuditLogs).values({
        id: generateId("aud"),
        adminId: admin.id,
        action: actionName,
        targetType: "USER",
        targetId: id,
        detailsJson: JSON.stringify({
          ...patch,
          notes: body.kycNotes ?? null,
        }),
        createdAt: now,
      });
    });

    const [updated] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    return NextResponse.json({
      ok: true,
      user: updated ? toPublicUser(updated) : null,
    });
  } catch (err) {
    console.error("PATCH /api/admin/users/[id] error:", err);
    return jsonError("Failed to update user account.", 500);
  }
}
