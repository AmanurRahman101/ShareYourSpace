import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, partnerReferrals } from "@/db/schema";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";
import { generateId } from "@/lib/utils";

const patchReferralSchema = z.object({
  status: z.enum(["NEW", "QUALIFIED", "CONTRACTED", "COMMISSION_PAID"]),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const admin = auth.user;

  const parsed = await parseBody(request, patchReferralSchema);
  if (parsed.error) return parsed.error;

  const { id } = await context.params;
  const [existing] = await db
    .select()
    .from(partnerReferrals)
    .where(eq(partnerReferrals.id, id))
    .limit(1);

  if (!existing) {
    return jsonError("Partner referral not found.", 404);
  }

  const now = new Date().toISOString();
  const patch = {
    status: parsed.data.status,
    notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
    updatedAt: now,
  };

  await db.transaction(async (tx) => {
    await tx
      .update(partnerReferrals)
      .set(patch)
      .where(eq(partnerReferrals.id, id));
    await tx.insert(adminAuditLogs).values({
      id: generateId("aud"),
      adminId: admin.id,
      action: "UPDATE_PARTNER_REFERRAL",
      targetType: "PARTNER_REFERRAL",
      targetId: id,
      detailsJson: JSON.stringify(patch),
      createdAt: now,
    });
  });

  const [updated] = await db
    .select()
    .from(partnerReferrals)
    .where(eq(partnerReferrals.id, id))
    .limit(1);

  return NextResponse.json({ ok: true, referral: updated });
}
