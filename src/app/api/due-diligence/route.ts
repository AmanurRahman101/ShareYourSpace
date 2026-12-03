import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { dueDiligenceOrders, spaces } from "@/db/schema";
import { requireUser } from "@/modules/auth/guards";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const baseQuery = db
    .select({
      order: dueDiligenceOrders,
      space: {
        id: spaces.id,
        slug: spaces.slug,
        title: spaces.title,
        zone: spaces.zone,
        city: spaces.city,
      },
    })
    .from(dueDiligenceOrders)
    .leftJoin(spaces, eq(dueDiligenceOrders.spaceId, spaces.id));

  const rows =
    user.role === "ADMIN"
      ? await baseQuery.orderBy(desc(dueDiligenceOrders.createdAt))
      : await baseQuery
          .where(eq(dueDiligenceOrders.buyerId, user.id))
          .orderBy(desc(dueDiligenceOrders.createdAt));

  return NextResponse.json({
    orders: rows.map((r) => ({
      ...r.order,
      space: r.space,
    })),
  });
}
