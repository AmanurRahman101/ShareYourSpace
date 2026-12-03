import React from "react";
import { redirect } from "next/navigation";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  deals,
  dueDiligenceOrders,
  partnerReferrals,
  payments,
  savedSpaces,
  spaces,
  users,
} from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import {
  DashboardClient,
  type DashboardDealSummary,
  type DashboardDueDiligenceItem,
  type DashboardPaymentItem,
  type DashboardReferralItem,
} from "@/components/dashboard/DashboardClient";
import type { SpaceCardItem } from "@/components/spaces/SpaceCard";

function toSpaceCard(sp: typeof spaces.$inferSelect): SpaceCardItem {
  return {
    id: sp.id,
    slug: sp.slug,
    title: sp.title,
    titleBn: sp.titleBn,
    summary: sp.summary,
    transactionType: sp.transactionType,
    category: sp.category,
    city: sp.city,
    zone: sp.zone,
    totalAreaSqft: sp.totalAreaSqft,
    availableAreaSqft: sp.availableAreaSqft,
    powerLoadKva: sp.powerLoadKva,
    parkingSlots: sp.parkingSlots,
    nearestMrtStation: sp.nearestMrtStation,
    mrtDistanceMeters: sp.mrtDistanceMeters,
    priceAmountBdt: sp.priceAmountBdt,
    priceUnit: sp.priceUnit,
    salamiAmountBdt: sp.salamiAmountBdt,
    estimatedCapRatePct: sp.estimatedCapRatePct,
    zoningAuthority: sp.zoningAuthority,
    fireNocVerified: sp.fireNocVerified,
    leedCertified: sp.leedCertified,
    verificationStatus: sp.verificationStatus,
    boostTier: sp.boostTier,
    status: sp.status,
    heroImage: sp.heroImage,
    lat: sp.lat,
    lng: sp.lng,
  };
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth?next=%2Fdashboard");
  }

  const [rawDeals, ownedSpaces, savedRows, userPayments, userDossiers, userReferrals] =
    await Promise.all([
      user.role === "ADMIN"
        ? db.select().from(deals).orderBy(desc(deals.updatedAt))
        : db
            .select()
            .from(deals)
            .where(or(eq(deals.buyerId, user.id), eq(deals.sellerId, user.id)))
            .orderBy(desc(deals.updatedAt)),
      db
        .select()
        .from(spaces)
        .where(eq(spaces.ownerId, user.id))
        .orderBy(desc(spaces.createdAt)),
      db
        .select({ space: spaces })
        .from(savedSpaces)
        .innerJoin(spaces, eq(savedSpaces.spaceId, spaces.id))
        .where(eq(savedSpaces.userId, user.id)),
      user.role === "ADMIN"
        ? db.select().from(payments).orderBy(desc(payments.createdAt))
        : db
            .select()
            .from(payments)
            .where(eq(payments.userId, user.id))
            .orderBy(desc(payments.createdAt)),
      db
        .select({
          order: dueDiligenceOrders,
          spaceTitle: spaces.title,
          spaceSlug: spaces.slug,
        })
        .from(dueDiligenceOrders)
        .leftJoin(spaces, eq(dueDiligenceOrders.spaceId, spaces.id))
        .where(eq(dueDiligenceOrders.buyerId, user.id))
        .orderBy(desc(dueDiligenceOrders.createdAt)),
      db
        .select()
        .from(partnerReferrals)
        .where(eq(partnerReferrals.userId, user.id))
        .orderBy(desc(partnerReferrals.createdAt)),
    ]);

  let enrichedDeals: DashboardDealSummary[] = [];
  if (rawDeals.length > 0) {
    const spaceIds = Array.from(new Set(rawDeals.map((d) => d.spaceId)));
    const userIds = Array.from(
      new Set(rawDeals.flatMap((d) => [d.buyerId, d.sellerId]))
    );
    const [matchedSpaces, matchedUsers] = await Promise.all([
      db.select().from(spaces).where(inArray(spaces.id, spaceIds)),
      db
        .select({
          id: users.id,
          name: users.name,
          companyName: users.companyName,
        })
        .from(users)
        .where(inArray(users.id, userIds)),
    ]);
    const spaceMap = new Map(matchedSpaces.map((s) => [s.id, s]));
    const userMap = new Map(matchedUsers.map((u) => [u.id, u]));

    enrichedDeals = rawDeals.map((d) => {
      const sp = spaceMap.get(d.spaceId);
      const buyer = userMap.get(d.buyerId);
      const seller = userMap.get(d.sellerId);
      return {
        id: d.id,
        dealCode: d.dealCode,
        stage: d.stage,
        requestedSqft: d.requestedSqft,
        selectedUnitLabel: d.selectedUnitLabel,
        offeredPriceBdt: d.offeredPriceBdt,
        updatedAt: d.updatedAt,
        space: sp
          ? {
              title: sp.title,
              zone: sp.zone,
              city: sp.city,
              heroImage: sp.heroImage,
              slug: sp.slug,
            }
          : null,
        buyer: buyer ? { name: buyer.name, companyName: buyer.companyName } : null,
        seller: seller
          ? { name: seller.name, companyName: seller.companyName }
          : null,
      };
    });
  }

  const initialPayments: DashboardPaymentItem[] = userPayments.map((p) => ({
    id: p.id,
    referenceCode: p.referenceCode,
    paymentType: p.paymentType,
    method: p.method,
    amountBdt: p.amountBdt,
    status: p.status,
    description: p.description,
    createdAt: p.createdAt,
  }));

  const initialDossiers: DashboardDueDiligenceItem[] = userDossiers.map((d) => ({
    id: d.order.id,
    spaceTitle: d.spaceTitle ?? "Commercial Space",
    spaceSlug: d.spaceSlug ?? "",
    status: d.order.status,
    amountBdt: d.order.amountBdt,
    reportSummary: d.order.reportSummary,
    createdAt: d.order.createdAt,
  }));

  const initialReferrals: DashboardReferralItem[] = userReferrals.map((r) => ({
    id: r.id,
    serviceType: r.serviceType,
    estimatedBudgetBdt: r.estimatedBudgetBdt,
    status: r.status,
    notes: r.notes,
    createdAt: r.createdAt,
  }));

  return (
    <DashboardClient
      initialUser={user}
      initialDeals={enrichedDeals}
      initialSpaces={ownedSpaces.map(toSpaceCard)}
      initialSaved={savedRows.map((r) => toSpaceCard(r.space))}
      initialPayments={initialPayments}
      initialDossiers={initialDossiers}
      initialReferrals={initialReferrals}
    />
  );
}
