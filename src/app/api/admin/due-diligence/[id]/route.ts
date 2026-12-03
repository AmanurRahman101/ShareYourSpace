import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, dueDiligenceOrders } from "@/db/schema";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";
import { generateId } from "@/lib/utils";

const patchOrderSchema = z.object({
  status: z.enum(["ORDERED", "IN_REVIEW", "DELIVERED"]),
  reportSummary: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const admin = auth.user;

  const parsed = await parseBody(request, patchOrderSchema);
  if (parsed.error) return parsed.error;

  const { id } = await context.params;
  const [existing] = await db
    .select()
    .from(dueDiligenceOrders)
    .where(eq(dueDiligenceOrders.id, id))
    .limit(1);

  if (!existing) {
    return jsonError("Due diligence order not found.", 404);
  }

  const now = new Date().toISOString();
  const patch = {
    status: parsed.data.status,
    reportSummary:
      parsed.data.reportSummary !== undefined
        ? parsed.data.reportSummary
        : existing.reportSummary,
    updatedAt: now,
  };

  await db.transaction(async (tx) => {
    await tx
      .update(dueDiligenceOrders)
      .set(patch)
      .where(eq(dueDiligenceOrders.id, id));
    await tx.insert(adminAuditLogs).values({
      id: generateId("aud"),
      adminId: admin.id,
      action: "UPDATE_DUE_DILIGENCE",
      targetType: "DUE_DILIGENCE",
      targetId: id,
      detailsJson: JSON.stringify(patch),
      createdAt: now,
    });
  });

  const [updated] = await db
    .select()
    .from(dueDiligenceOrders)
    .where(eq(dueDiligenceOrders.id, id))
    .limit(1);

  return NextResponse.json({ ok: true, order: updated });
}
