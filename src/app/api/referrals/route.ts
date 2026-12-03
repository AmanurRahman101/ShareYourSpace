import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { deals, partnerReferrals, spaces } from "@/db/schema";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { getPublicSettings } from "@/modules/settings/service";
import { generateId } from "@/lib/utils";

const createReferralSchema = z.object({
  spaceId: z.string().trim().min(1).nullable().optional(),
  dealId: z.string().trim().min(1).nullable().optional(),
  serviceType: z.enum([
    "INTERIOR_FITOUT",
    "FIRE_NOC_COMPLIANCE",
    "LEGAL_DEED_DRAFTING",
    "COMMERCIAL_MOVING",
  ]),
  estimatedBudgetBdt: z.number().finite().positive("Estimated budget must be positive."),
  notes: z.string().trim().max(1000).optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const list =
    user.role === "ADMIN"
      ? await db.select().from(partnerReferrals).orderBy(desc(partnerReferrals.createdAt))
      : await db
          .select()
          .from(partnerReferrals)
          .where(eq(partnerReferrals.userId, user.id))
          .orderBy(desc(partnerReferrals.createdAt));

  return NextResponse.json({ referrals: list });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const parsed = await parseBody(request, createReferralSchema);
  if (parsed.error) return parsed.error;

  const d = parsed.data;
  try {
    let resolvedSpaceId = d.spaceId ?? null;
    if (d.dealId) {
      const [deal] = await db
        .select()
        .from(deals)
        .where(eq(deals.id, d.dealId))
        .limit(1);
      if (!deal) {
        return jsonError("Referenced deal room not found.", 404);
      }
      if (
        deal.buyerId !== user.id &&
        deal.sellerId !== user.id &&
        user.role !== "ADMIN"
      ) {
        return jsonError("Forbidden: you do not have access to this deal room.", 403);
      }
      resolvedSpaceId = resolvedSpaceId ?? deal.spaceId;
    }

    if (resolvedSpaceId) {
      const [sp] = await db
        .select({ id: spaces.id })
        .from(spaces)
        .where(eq(spaces.id, resolvedSpaceId))
        .limit(1);
      if (!sp) {
        return jsonError("Referenced commercial space not found.", 404);
      }
    }

    const settings = await getPublicSettings();
    const referralFeePct = settings.partner_referral_fee_pct;
    const estimatedCommissionBdt = Math.round(
      d.estimatedBudgetBdt * (referralFeePct / 100)
    );
    const now = new Date().toISOString();
    const record = {
      id: generateId("ref"),
      userId: user.id,
      spaceId: resolvedSpaceId,
      dealId: d.dealId ?? null,
      serviceType: d.serviceType,
      estimatedBudgetBdt: Math.round(d.estimatedBudgetBdt),
      referralFeePct,
      estimatedCommissionBdt,
      status: "NEW" as const,
      notes: d.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(partnerReferrals).values(record);
    return NextResponse.json({ referral: record }, { status: 201 });
  } catch (err) {
    console.error("POST /api/referrals error:", err);
    return jsonError("Could not submit B2B partner referral.", 500);
  }
}
