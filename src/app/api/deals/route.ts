import { NextResponse } from "next/server";
import { desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { deals, spaces, users } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { createOrOpenDeal } from "@/modules/deals/engine";

const createDealSchema = z.object({
  spaceId: z.string().trim().min(1, "spaceId is required."),
  requestedSqft: z.number().finite().positive().optional(),
  selectedUnitLabel: z.string().trim().max(160).optional(),
  offeredPriceBdt: z.number().finite().positive().optional(),
  message: z.string().trim().max(2000).optional(),
  viewingDate: z.string().trim().max(80).optional(),
  viewingType: z.enum(["IN_PERSON", "VIRTUAL_360"]).optional(),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (auth.error) return auth.error;
    const user = auth.user;

    const allDeals =
      user.role === "ADMIN"
        ? await db.select().from(deals).orderBy(desc(deals.updatedAt))
        : await db
            .select()
            .from(deals)
            .where(or(eq(deals.buyerId, user.id), eq(deals.sellerId, user.id)))
            .orderBy(desc(deals.updatedAt));

    if (allDeals.length === 0) {
      return NextResponse.json({ deals: [] });
    }

    const spaceIds = Array.from(new Set(allDeals.map((d) => d.spaceId)));
    const userIds = Array.from(
      new Set(allDeals.flatMap((d) => [d.buyerId, d.sellerId]))
    );

    const [matchedSpaces, matchedUsers] = await Promise.all([
      db.select().from(spaces).where(inArray(spaces.id, spaceIds)),
      db
        .select({
          id: users.id,
          name: users.name,
          companyName: users.companyName,
          phone: users.phone,
          avatarColor: users.avatarColor,
        })
        .from(users)
        .where(inArray(users.id, userIds)),
    ]);

    const userMap = new Map(matchedUsers.map((u) => [u.id, u]));
    const spaceMap = new Map(matchedSpaces.map((s) => [s.id, s]));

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
        buyer: buyer ?? null,
        seller: seller ?? null,
      };
    });

    return NextResponse.json({ deals: enriched });
  } catch (err) {
    console.error("GET /api/deals error:", err);
    return jsonError("Failed to load deals.", 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.error) return auth.error;
    const user = auth.user;

    const parsed = await parseBody(request, createDealSchema);
    if (parsed.error) return parsed.error;

    const deal = await createOrOpenDeal({
      spaceId: parsed.data.spaceId,
      buyer: user,
      requestedSqft: parsed.data.requestedSqft,
      selectedUnitLabel: parsed.data.selectedUnitLabel,
      offeredPriceBdt: parsed.data.offeredPriceBdt,
      message: parsed.data.message,
      viewingDate: parsed.data.viewingDate,
      viewingType: parsed.data.viewingType,
    });

    return NextResponse.json({ deal }, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonError(err.message, err.status);
    }
    const msg = err instanceof Error ? err.message : "Could not create deal.";
    return jsonError(msg, 400);
  }
}
