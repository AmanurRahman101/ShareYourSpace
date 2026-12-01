import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { deals, dealMessages, spaces, users, payments } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { transitionDeal } from "@/modules/deals/engine";
import { safeJsonParse } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to view this Deal Room." }, { status: 401 });
    }

    const { id } = await context.params;
    const [deal] = await db.select().from(deals).where(eq(deals.id, id)).limit(1);
    if (!deal) {
      return NextResponse.json({ error: "Deal Room not found." }, { status: 404 });
    }

    if (
      user.role !== "ADMIN" &&
      user.id !== deal.buyerId &&
      user.id !== deal.sellerId
    ) {
      return NextResponse.json({ error: "Access denied to this Deal Room." }, { status: 403 });
    }

    const [space] = await db.select().from(spaces).where(eq(spaces.id, deal.spaceId)).limit(1);
    const [buyer] = await db.select().from(users).where(eq(users.id, deal.buyerId)).limit(1);
    const [seller] = await db.select().from(users).where(eq(users.id, deal.sellerId)).limit(1);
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
      buyer: buyer
        ? {
            id: buyer.id,
            name: buyer.name,
            email: buyer.email,
            phone: buyer.phone,
            companyName: buyer.companyName,
            nidVerified: buyer.nidVerified,
            avatarColor: buyer.avatarColor,
          }
        : null,
      seller: seller
        ? {
            id: seller.id,
            name: seller.name,
            email: seller.email,
            phone: seller.phone,
            companyName: seller.companyName,
            nidVerified: seller.nidVerified,
            avatarColor: seller.avatarColor,
          }
        : null,
      messages: messages.map((m) => ({
        ...m,
        metadata: safeJsonParse(m.metadataJson, null),
      })),
      payments: dealPayments,
    });
  } catch (err) {
    console.error("GET /api/deals/[id] error:", err);
    return NextResponse.json({ error: "Failed to load deal room." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const body = await request.json();
    const updated = await transitionDeal(id, user, body);
    return NextResponse.json({ deal: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Action failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
