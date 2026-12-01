import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  adminAuditLogs,
  dealMessages,
  deals,
  payments,
  spaces,
} from "@/db/schema";
import { generateId } from "@/lib/utils";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";

const adminDealPatchSchema = z.object({
  action: z.enum(["RELEASE_ESCROW", "REFUND_ESCROW", "ADMIN_CANCEL"]),
  notes: z.string().trim().max(1000).optional(),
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
    return jsonError("Deal id is required.", 400);
  }

  const parsed = await parseBody(request, adminDealPatchSchema);
  if (parsed.error) return parsed.error;
  const { action, notes } = parsed.data;

  const [deal] = await db
    .select()
    .from(deals)
    .where(eq(deals.id, id))
    .limit(1);
  if (!deal) {
    return jsonError("Deal room not found.", 404);
  }

  if (deal.stage === "CLOSED_WON" || deal.stage === "CANCELLED") {
    return jsonError(
      `Deal ${deal.dealCode} is already finalized (${deal.stage}).`,
      400
    );
  }

  const [space] = await db
    .select()
    .from(spaces)
    .where(eq(spaces.id, deal.spaceId))
    .limit(1);

  const now = new Date().toISOString();

  if (action === "RELEASE_ESCROW") {
    if (deal.stage !== "ESCROW_FUNDED" || deal.escrowStatus !== "HELD") {
      return jsonError(
        "Escrow can only be released for deals in ESCROW_FUNDED stage with HELD funds.",
        400
      );
    }

    const finalSpaceStatus =
      space?.transactionType === "BUY" || space?.transactionType === "JV"
        ? "SOLD"
        : "LEASED";

    try {
      await db.transaction(async (tx) => {
        await tx
          .update(deals)
          .set({
            stage: "CLOSED_WON",
            escrowStatus: "RELEASED",
            escrowReleasedAt: now,
            notes: notes ? notes : deal.notes,
            updatedAt: now,
          })
          .where(eq(deals.id, id));

        if (space) {
          await tx
            .update(spaces)
            .set({ status: finalSpaceStatus, updatedAt: now })
            .where(eq(spaces.id, space.id));
        }

        await tx
          .update(payments)
          .set({
            payoutStatus: "RELEASED",
            payoutUpdatedAt: now,
          })
          .where(
            and(
              eq(payments.dealId, id),
              or(
                eq(payments.paymentType, "ESCROW_TOKEN"),
                eq(payments.paymentType, "FLEX_BOOKING")
              )
            )
          );

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: id,
          senderId: admin.id,
          senderRole: "ADMIN",
          messageType: "ESCROW",
          body: `Admin released escrow funds and closed deal ${deal.dealCode} as CLOSED_WON.${notes ? ` Note: ${notes}` : ""}`,
          metadataJson: JSON.stringify({ action, notes: notes ?? null }),
          createdAt: now,
        });

        await tx.insert(adminAuditLogs).values({
          id: generateId("aud"),
          adminId: admin.id,
          action: "RELEASE_ESCROW",
          targetType: "DEAL",
          targetId: id,
          detailsJson: JSON.stringify({
            dealCode: deal.dealCode,
            escrowAmountBdt: deal.escrowAmountBdt,
            finalSpaceStatus,
            notes: notes ?? null,
          }),
          createdAt: now,
        });
      });

      const [updated] = await db
        .select()
        .from(deals)
        .where(eq(deals.id, id))
        .limit(1);

      return NextResponse.json({ ok: true, deal: updated });
    } catch (err) {
      console.error("PATCH /api/admin/deals/[id] RELEASE_ESCROW error:", err);
      return jsonError("Failed to release escrow.", 500);
    }
  }

  if (action === "REFUND_ESCROW") {
    if (deal.stage !== "ESCROW_FUNDED" || deal.escrowStatus !== "HELD") {
      return jsonError(
        "Escrow can only be refunded for deals in ESCROW_FUNDED stage with HELD funds.",
        400
      );
    }

    try {
      await db.transaction(async (tx) => {
        await tx
          .update(deals)
          .set({
            stage: "CANCELLED",
            escrowStatus: "REFUNDED",
            escrowReleasedAt: now,
            notes: notes ? notes : deal.notes,
            updatedAt: now,
          })
          .where(eq(deals.id, id));

        if (space) {
          await tx
            .update(spaces)
            .set({ status: "ACTIVE", updatedAt: now })
            .where(eq(spaces.id, space.id));
        }

        await tx
          .update(payments)
          .set({
            status: "REFUNDED",
            payoutStatus: "REFUNDED",
            payoutAmountBdt: 0,
            payoutUpdatedAt: now,
          })
          .where(
            and(
              eq(payments.dealId, id),
              or(
                eq(payments.paymentType, "ESCROW_TOKEN"),
                eq(payments.paymentType, "FLEX_BOOKING")
              )
            )
          );

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: id,
          senderId: admin.id,
          senderRole: "ADMIN",
          messageType: "ESCROW",
          body: `Admin refunded escrow funds for deal ${deal.dealCode} and restored space to ACTIVE.${notes ? ` Note: ${notes}` : ""}`,
          metadataJson: JSON.stringify({ action, notes: notes ?? null }),
          createdAt: now,
        });

        await tx.insert(adminAuditLogs).values({
          id: generateId("aud"),
          adminId: admin.id,
          action: "REFUND_ESCROW",
          targetType: "DEAL",
          targetId: id,
          detailsJson: JSON.stringify({
            dealCode: deal.dealCode,
            refundedEscrowBdt: deal.escrowAmountBdt,
            notes: notes ?? null,
          }),
          createdAt: now,
        });
      });

      const [updated] = await db
        .select()
        .from(deals)
        .where(eq(deals.id, id))
        .limit(1);

      return NextResponse.json({ ok: true, deal: updated });
    } catch (err) {
      console.error("PATCH /api/admin/deals/[id] REFUND_ESCROW error:", err);
      return jsonError("Failed to refund escrow.", 500);
    }
  }

  // ADMIN_CANCEL
  try {
    await db.transaction(async (tx) => {
      const hadHeldEscrow = deal.escrowStatus === "HELD";
      await tx
        .update(deals)
        .set({
          stage: "CANCELLED",
          escrowStatus: hadHeldEscrow ? "REFUNDED" : deal.escrowStatus,
          escrowReleasedAt: hadHeldEscrow ? now : deal.escrowReleasedAt,
          notes: notes ? notes : deal.notes,
          updatedAt: now,
        })
        .where(eq(deals.id, id));

      if (space && space.status === "UNDER_OFFER") {
        await tx
          .update(spaces)
          .set({ status: "ACTIVE", updatedAt: now })
          .where(eq(spaces.id, space.id));
      }

      if (hadHeldEscrow) {
        await tx
          .update(payments)
          .set({
            status: "REFUNDED",
            payoutStatus: "REFUNDED",
            payoutAmountBdt: 0,
            payoutUpdatedAt: now,
          })
          .where(
            and(
              eq(payments.dealId, id),
              or(
                eq(payments.paymentType, "ESCROW_TOKEN"),
                eq(payments.paymentType, "FLEX_BOOKING")
              )
            )
          );
      }

      await tx.insert(dealMessages).values({
        id: generateId("msg"),
        dealId: id,
        senderId: admin.id,
        senderRole: "ADMIN",
        messageType: "SYSTEM",
        body: `Admin cancelled deal ${deal.dealCode}.${notes ? ` Note: ${notes}` : ""}`,
        metadataJson: JSON.stringify({ action, notes: notes ?? null }),
        createdAt: now,
      });

      await tx.insert(adminAuditLogs).values({
        id: generateId("aud"),
        adminId: admin.id,
        action: "ADMIN_CANCEL",
        targetType: "DEAL",
        targetId: id,
        detailsJson: JSON.stringify({
          dealCode: deal.dealCode,
          previousStage: deal.stage,
          notes: notes ?? null,
        }),
        createdAt: now,
      });
    });

    const [updated] = await db
      .select()
      .from(deals)
      .where(eq(deals.id, id))
      .limit(1);

    return NextResponse.json({ ok: true, deal: updated });
  } catch (err) {
    console.error("PATCH /api/admin/deals/[id] ADMIN_CANCEL error:", err);
    return jsonError("Failed to cancel deal.", 500);
  }
}
