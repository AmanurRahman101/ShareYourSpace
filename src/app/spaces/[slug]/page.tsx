import React from "react";
import { notFound } from "next/navigation";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { dueDiligenceOrders, leadUnlocks, spaces, users } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { maskBangladeshPhone } from "@/modules/monetization/bd-model";
import { safeJsonParse } from "@/lib/utils";
import { SpaceDetailClient } from "@/components/spaces/SpaceDetailClient";

export const dynamic = "force-dynamic";

export default async function SpaceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [row] = await db
    .select({
      space: spaces,
      owner: {
        id: users.id,
        name: users.name,
        companyName: users.companyName,
        role: users.role,
        phone: users.phone,
        email: users.email,
        nidVerified: users.nidVerified,
        avatarColor: users.avatarColor,
        subscriptionTier: users.subscriptionTier,
      },
    })
    .from(spaces)
    .leftJoin(users, eq(spaces.ownerId, users.id))
    .where(or(eq(spaces.slug, slug), eq(spaces.id, slug)))
    .limit(1);

  if (!row) notFound();

  const currentUser = await getCurrentUser();
  let contactUnlocked = Boolean(
    currentUser &&
      (currentUser.id === row.space.ownerId || currentUser.role === "ADMIN")
  );
  let buyerDueDiligence: {
    id: string;
    status: string;
    reportSummary: string | null;
    createdAt: string;
  } | null = null;

  if (currentUser) {
    if (!contactUnlocked) {
      const [unlock] = await db
        .select({ id: leadUnlocks.id })
        .from(leadUnlocks)
        .where(
          and(
            eq(leadUnlocks.userId, currentUser.id),
            eq(leadUnlocks.spaceId, row.space.id)
          )
        )
        .limit(1);
      contactUnlocked = Boolean(unlock);
    }

    const [ddOrder] = await db
      .select({
        id: dueDiligenceOrders.id,
        status: dueDiligenceOrders.status,
        reportSummary: dueDiligenceOrders.reportSummary,
        createdAt: dueDiligenceOrders.createdAt,
      })
      .from(dueDiligenceOrders)
      .where(
        and(
          eq(dueDiligenceOrders.spaceId, row.space.id),
          eq(dueDiligenceOrders.buyerId, currentUser.id)
        )
      )
      .orderBy(desc(dueDiligenceOrders.createdAt))
      .limit(1);
    buyerDueDiligence = ddOrder ?? null;
  }

  const detailed = {
    ...row.space,
    amenities: safeJsonParse<string[]>(row.space.amenitiesJson, []),
    floorUnits: safeJsonParse(row.space.floorUnitsJson, []),
    gallery: safeJsonParse<string[]>(row.space.galleryJson, [row.space.heroImage]),
    documents: safeJsonParse(row.space.documentsJson, []),
    contactUnlocked,
    buyerDueDiligence,
    owner: row.owner
      ? {
          id: row.owner.id,
          name: row.owner.name,
          companyName: row.owner.companyName,
          role: row.owner.role,
          phone: contactUnlocked
            ? row.owner.phone
            : maskBangladeshPhone(row.owner.phone),
          email: contactUnlocked ? row.owner.email : null,
          nidVerified: row.owner.nidVerified,
          avatarColor: row.owner.avatarColor,
          subscriptionTier: row.owner.subscriptionTier,
        }
      : null,
  };

  return <SpaceDetailClient space={detailed} />;
}
