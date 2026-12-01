import { NextResponse } from "next/server";
import { desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { deals, spaces, users } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { createOrOpenDeal } from "@/modules/deals/engine";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ deals: [] });
    }

    const allDeals =
      user.role === "ADMIN"
        ? await db.select().from(deals).orderBy(desc(deals.updatedAt))
        : await db
            .select()
            .from(deals)
            .where(or(eq(deals.buyerId, user.id), eq(deals.sellerId, user.id)))
            .orderBy(desc(deals.updatedAt));

    const allUsers = await db.select().from(users);
    const allSpaces = await db.select().from(spaces);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const spaceMap = new Map(allSpaces.map((s) => [s.id, s]));

    const enriched = allDeals.map((d) => {
      const sp = spaceMap.get(d.spaceId);
      const buyer = userMap.get(d.buyerId);
      const seller = userMap.get(d.sellerId);
      return {
        ...d,
        space: sp
          ? {
              id: sp.id,
              slug: sp.slug,
              title: sp.title,
              zone: sp.zone,
              city: sp.city,
              heroImage: sp.heroImage,
              transactionType: sp.transactionType,
              priceAmountBdt: sp.priceAmountBdt,
              priceUnit: sp.priceUnit,
              status: sp.status,
            }
          : null,
        buyer: buyer
          ? { id: buyer.id, name: buyer.name, companyName: buyer.companyName, phone: buyer.phone, avatarColor: buyer.avatarColor }
          : null,
        seller: seller
          ? { id: seller.id, name: seller.name, companyName: seller.companyName, phone: seller.phone, avatarColor: seller.avatarColor }
          : null,
      };
    });

    return NextResponse.json({ deals: enriched });
  } catch (err) {
    console.error("GET /api/deals error:", err);
    return NextResponse.json({ error: "Failed to load deals." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to open a Deal Room or schedule a viewing." }, { status: 401 });
    }

    const body = await request.json();
    const deal = await createOrOpenDeal({
      spaceId: body.spaceId,
      buyer: user,
      requestedSqft: Number(body.requestedSqft || 0),
      selectedUnitLabel: body.selectedUnitLabel,
      offeredPriceBdt: Number(body.offeredPriceBdt || 0),
      message: body.message,
      viewingDate: body.viewingDate,
      viewingType: body.viewingType,
    });

    return NextResponse.json({ deal }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not create deal.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
