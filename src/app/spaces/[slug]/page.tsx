import React from "react";
import { notFound } from "next/navigation";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { spaces, users } from "@/db/schema";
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

  const detailed = {
    ...row.space,
    amenities: safeJsonParse<string[]>(row.space.amenitiesJson, []),
    floorUnits: safeJsonParse(row.space.floorUnitsJson, []),
    gallery: safeJsonParse<string[]>(row.space.galleryJson, [row.space.heroImage]),
    documents: safeJsonParse(row.space.documentsJson, []),
    owner: row.owner,
  };

  return <SpaceDetailClient space={detailed} />;
}
