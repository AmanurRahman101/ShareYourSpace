import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { deals, dealMessages, spaces, users, payments } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { transitionDeal } from "@/modules/deals/engine";
import { safeJsonParse } from "@/lib/utils";

const dealTransitionSchema = z.object({
  action: z.enum([
    "SCHEDULE_VIEWING",
    "SIGN_NDA",
    "SUBMIT_LOI",
    "COUNTER_OFFER",
    "ACCEPT_OFFER",
    "CLOSE_DEAL",
    "CANCEL_DEAL",
    "SEND_MESSAGE",
  ]),
  viewingDate: z.string().trim().max(80).optional(),
  viewingType: z.enum(["IN_PERSON", "VIRTUAL_360"]).optional(),
  ndaSignerName: z.string().trim().max(160).optional(),
  requestedSqft: z.number().finite().positive().optional(),
  selectedUnitLabel: z.string().trim().max(160).optional(),
  offeredPriceBdt: z.number().finite().positive().optional(),
  offeredAdvanceMonths: z.number().finite().min(0).optional(),
  proposedTermMonths: z.number().finite().min(0).optional(),
  rentFreeFitoutDays: z.number().finite().min(0).optional(),
  message: z.string().trim().max(2000).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.error) return auth.error;
    const user = auth.user;

    const { id } = await context.params;
    const [deal] = await db
      .select()
      .from(deals)
      .where(eq(deals.id, id))
      .limit(1);
    if (!deal) {
      return jsonError("Deal Room not found.", 404);
    }

    if (
      user.role !== "ADMIN" &&
      user.id !== deal.buyerId &&
      user.id !== deal.sellerId
    ) {
      return jsonError("Access denied to this Deal Room.", 403);
    }

    const [space] = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, deal.spaceId))
      .limit(1);
    const [buyer] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        companyName: users.companyName,
        nidVerified: users.nidVerified,
        avatarColor: users.avatarColor,
      })
      .from(users)
      .where(eq(users.id, deal.buyerId))
      .limit(1);
    const [seller] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        companyName: users.companyName,
        nidVerified: users.nidVerified,
        avatarColor: users.avatarColor,
      })
      .from(users)
      .where(eq(users.id, deal.sellerId))
      .limit(1);
    const messages = await db
      .select()
      .from(dealMessages)
      .where(eq(dealMessages.dealId, deal.id))
      .orderBy(asc(dealMessages.createdAt));
    const dealPayments = await db
      .select()
      .from(payments)
      .where(eq(payments.dealId, deal.id));

    return NextResponse.json({
      deal,
      space: space
        ? {
            ...space,
            documents: safeJsonParse(space.documentsJson, []),
            floorUnits: safeJsonParse(space.floorUnitsJson, []),
          }
        : null,
      buyer: buyer ?? null,
      seller: seller ?? null,
      messages: messages.map((m) => ({
        ...m,
        metadata: safeJsonParse(m.metadataJson, null),
      })),
      payments: dealPayments,
    });
  } catch (err) {
    console.error("GET /api/deals/[id] error:", err);
    return jsonError("Failed to load deal room.", 500);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.error) return auth.error;
    const user = auth.user;

    const { id } = await context.params;
    const parsed = await parseBody(request, dealTransitionSchema);
    if (parsed.error) return parsed.error;

    const updated = await transitionDeal(id, user, parsed.data);
    return NextResponse.json({ deal: updated });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonError(err.message, err.status);
    }
    const msg = err instanceof Error ? err.message : "Action failed.";
    return jsonError(msg, 400);
  }
}
