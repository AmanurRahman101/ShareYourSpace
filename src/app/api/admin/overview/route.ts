import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  adminAuditLogs,
  deals,
  dueDiligenceOrders,
  leadUnlocks,
  partnerReferrals,
  payments,
  platformSettings,
  spaces,
  users,
} from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { generateId } from "@/lib/utils";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";
import { toPublicUser } from "@/modules/auth/session";
import { upsertPlatformSettings } from "@/modules/settings/service";

const adminPatchSchema = z.discriminatedUnion("target", [
  z.object({
    target: z.literal("SPACE"),
    id: z.string().trim().min(1, "Space id is required."),
    verificationStatus: z
      .enum(["UNVERIFIED", "PENDING_AUDIT", "VERIFIED", "REJECTED"])
      .optional(),
    verificationNotes: z.string().trim().max(1000).nullable().optional(),
    status: z
      .enum(["ACTIVE", "UNDER_OFFER", "LEASED", "SOLD", "ARCHIVED"])
      .optional(),
    boostTier: z.enum(["STANDARD", "FEATURED", "SIGNATURE"]).optional(),
    fireNocVerified: z.boolean().optional(),
    fireSafetyCertified: z.boolean().optional(),
    difeCompliant: z.boolean().optional(),
  }),
  z.object({
    target: z.literal("USER"),
    id: z.string().trim().min(1, "User id is required."),
    nidVerified: z.boolean().optional(),
    kycStatus: z
      .enum(["UNSUBMITTED", "PENDING", "VERIFIED", "REJECTED"])
      .optional(),
    kycNotes: z.string().trim().max(1000).nullable().optional(),
    subscriptionTier: z
      .enum(["FREE", "GROWTH_BROKER", "DEVELOPER_PRO"])
      .optional(),
    role: z.enum(["BUYER", "SELLER", "BROKER", "ADMIN"]).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  }),
  z.object({
    target: z.literal("SETTING"),
    key: z.string().trim().min(1, "Setting key is required."),
    value: z.union([z.string(), z.number()]),
  }),
]);

function extractLogNote(detailsJson: string | null): string | null {
  if (!detailsJson) return null;
  try {
    const parsed = JSON.parse(detailsJson) as Record<string, unknown>;
    const candidate =
      parsed.notes ??
      parsed.verificationNotes ??
      parsed.kycNotes ??
      parsed.reason;
    return typeof candidate === "string" && candidate.trim()
      ? candidate.trim()
      : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const [
    allUsers,
    allSpaces,
    allDeals,
    allPayments,
    settings,
    rawAuditLogs,
    allDueDiligence,
    allReferrals,
    allLeadUnlocks,
  ] = await Promise.all([
    db.select().from(users).orderBy(desc(users.createdAt)),
    db.select().from(spaces).orderBy(desc(spaces.createdAt)),
    db.select().from(deals).orderBy(desc(deals.updatedAt)),
    db.select().from(payments).orderBy(desc(payments.createdAt)),
    db.select().from(platformSettings),
    db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(120),
    db
      .select()
      .from(dueDiligenceOrders)
      .orderBy(desc(dueDiligenceOrders.createdAt)),
    db
      .select()
      .from(partnerReferrals)
      .orderBy(desc(partnerReferrals.createdAt)),
    db.select().from(leadUnlocks),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  const spaceMap = new Map(allSpaces.map((s) => [s.id, s]));
  const dealMap = new Map(allDeals.map((d) => [d.id, d]));

  const nonRefundedPayments = allPayments.filter((p) => p.status !== "REFUNDED");
  const totalGrossBdt = nonRefundedPayments.reduce(
    (acc, p) => acc + p.amountBdt,
    0
  );
  const totalRevenueBdt = nonRefundedPayments.reduce(
    (acc, p) => acc + p.platformFeeBdt,
    0
  );
  const totalEscrowHeldBdt = allDeals
    .filter((d) => d.stage === "ESCROW_FUNDED" && d.escrowStatus === "HELD")
    .reduce((acc, d) => acc + d.escrowAmountBdt, 0);

  const enrichedDeals = allDeals.map((d) => {
    const sp = spaceMap.get(d.spaceId);
    const buyer = userMap.get(d.buyerId);
    const seller = userMap.get(d.sellerId);
    return {
      ...d,
      spaceTitle: sp?.title ?? "Commercial Space",
      spaceSlug: sp?.slug ?? "",
      spaceZone: sp?.zone ?? "",
      buyerName: buyer?.name ?? "Buyer",
      buyerEmail: buyer?.email ?? "",
      sellerName: seller?.name ?? "Landlord",
      sellerEmail: seller?.email ?? "",
    };
  });

  const payouts = allPayments
    .filter(
      (p) =>
        p.payoutStatus !== "NA" ||
        p.paymentType === "ESCROW_TOKEN" ||
        p.paymentType === "FLEX_BOOKING"
    )
    .map((p) => {
      const deal = p.dealId ? dealMap.get(p.dealId) : undefined;
      const space = p.spaceId
        ? spaceMap.get(p.spaceId)
        : deal
        ? spaceMap.get(deal.spaceId)
        : undefined;
      const seller = deal ? userMap.get(deal.sellerId) : space ? userMap.get(space.ownerId) : undefined;
      const payer = userMap.get(p.userId);
      const netPayoutBdt =
        p.status === "REFUNDED" || p.payoutStatus === "REFUNDED"
          ? 0
          : p.payoutAmountBdt > 0
          ? p.payoutAmountBdt
          : Math.max(0, Math.round(p.amountBdt - p.platformFeeBdt));

      return {
        id: p.id,
        referenceCode: p.referenceCode,
        dealId: p.dealId,
        dealCode: deal?.dealCode ?? null,
        spaceTitle: space?.title ?? null,
        payerName: payer?.name ?? "User",
        sellerName: seller?.name ?? "Platform",
        paymentType: p.paymentType,
        method: p.method,
        grossAmountBdt: p.amountBdt,
        platformFeeBdt: p.platformFeeBdt,
        netPayoutBdt,
        status: p.status,
        payoutStatus: p.payoutStatus,
        payoutUpdatedAt: p.payoutUpdatedAt ?? p.createdAt,
        createdAt: p.createdAt,
      };
    });

  const totalPayoutsReleasedBdt = payouts
    .filter((p) => p.payoutStatus === "RELEASED")
    .reduce((acc, p) => acc + p.netPayoutBdt, 0);

  const auditLogs = rawAuditLogs.map((log) => ({
    ...log,
    actorId: log.adminId,
    adminName: userMap.get(log.adminId)?.name ?? "Admin",
    notes: extractLogNote(log.detailsJson),
  }));

  const enrichedDueDiligence = allDueDiligence.map((o) => {
    const sp = spaceMap.get(o.spaceId);
    const buyer = userMap.get(o.buyerId);
    return {
      ...o,
      spaceTitle: sp?.title ?? "Commercial Space",
      spaceSlug: sp?.slug ?? "",
      spaceZone: sp?.zone ?? "",
      buyerName: buyer?.name ?? "Buyer",
      buyerEmail: buyer?.email ?? "",
    };
  });

  const enrichedReferrals = allReferrals.map((r) => {
    const u = userMap.get(r.userId);
    const sp = r.spaceId ? spaceMap.get(r.spaceId) : undefined;
    const dl = r.dealId ? dealMap.get(r.dealId) : undefined;
    return {
      ...r,
      userName: u?.name ?? "Member",
      userEmail: u?.email ?? "",
      spaceTitle: sp?.title ?? null,
      dealCode: dl?.dealCode ?? null,
    };
  });

  const brokeragePipelineBdt = allDeals
    .filter((d) => d.stage !== "CANCELLED" && d.commissionStatus !== "COLLECTED")
    .reduce((acc, d) => acc + (d.brokerageFeeBdt || 0), 0);
  const brokerageCollectedBdt = allDeals
    .filter((d) => d.commissionStatus === "COLLECTED")
    .reduce((acc, d) => acc + (d.brokerageFeeBdt || 0), 0);
  const partnerReferralPipelineBdt = allReferrals.reduce(
    (acc, r) => acc + (r.estimatedCommissionBdt || 0),
    0
  );

  return NextResponse.json({
    metrics: {
      totalUsers: allUsers.length,
      pendingKycUsers: allUsers.filter((u) => u.kycStatus === "PENDING").length,
      suspendedUsers: allUsers.filter((u) => u.status === "SUSPENDED").length,
      totalSpaces: allSpaces.length,
      verifiedSpaces: allSpaces.filter(
        (s) => s.verificationStatus === "VERIFIED"
      ).length,
      pendingAudits: allSpaces.filter(
        (s) => s.verificationStatus === "PENDING_AUDIT"
      ).length,
      rejectedSpaces: allSpaces.filter(
        (s) => s.verificationStatus === "REJECTED"
      ).length,
      activeDeals: allDeals.filter(
        (d) => !["CLOSED_WON", "CANCELLED"].includes(d.stage)
      ).length,
      escrowFundedDeals: allDeals.filter((d) => d.stage === "ESCROW_FUNDED")
        .length,
      closedDeals: allDeals.filter((d) => d.stage === "CLOSED_WON").length,
      totalGrossBdt,
      totalRevenueBdt,
      platformRevenueBdt: totalRevenueBdt,
      totalEscrowHeldBdt,
      escrowHeldBdt: totalEscrowHeldBdt,
      totalPayoutsReleasedBdt,
      brokeragePipelineBdt,
      brokerageCollectedBdt,
      pendingDueDiligence: allDueDiligence.filter((o) => o.status !== "DELIVERED")
        .length,
      partnerReferralPipelineBdt,
      leadUnlocksCount: allLeadUnlocks.length,
    },
    users: allUsers.map(toPublicUser),
    spaces: allSpaces,
    deals: enrichedDeals,
    payments: allPayments,
    payouts,
    dueDiligenceOrders: enrichedDueDiligence,
    partnerReferrals: enrichedReferrals,
    auditLogs,
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const admin = auth.user;

  const parsed = await parseBody(request, adminPatchSchema);
  if (parsed.error) return parsed.error;

  const body = parsed.data;
  const now = new Date().toISOString();

  try {
    if (body.target === "SPACE") {
      const [existing] = await db
        .select()
        .from(spaces)
        .where(eq(spaces.id, body.id))
        .limit(1);
      if (!existing) {
        return jsonError("Commercial space not found.", 404);
      }

      const patch: Record<string, unknown> = {};
      if (body.verificationStatus !== undefined) {
        patch.verificationStatus = body.verificationStatus;
        if (
          body.verificationStatus === "VERIFIED" ||
          body.verificationStatus === "REJECTED"
        ) {
          patch.verifiedBy = admin.id;
          patch.verifiedAt = now;
        }
      }
      if (body.verificationNotes !== undefined) {
        patch.verificationNotes = body.verificationNotes;
      }
      if (body.status !== undefined) patch.status = body.status;
      if (body.boostTier !== undefined) patch.boostTier = body.boostTier;
      const fireFlag = body.fireSafetyCertified ?? body.fireNocVerified;
      if (fireFlag !== undefined) patch.fireNocVerified = fireFlag;
      if (body.difeCompliant !== undefined) {
        patch.difeCompliant = body.difeCompliant;
      }

      if (Object.keys(patch).length === 0) {
        return jsonError("No space fields provided to update.", 400);
      }

      patch.updatedAt = now;

      await db.transaction(async (tx) => {
        await tx.update(spaces).set(patch).where(eq(spaces.id, body.id));
        await tx.insert(adminAuditLogs).values({
          id: generateId("aud"),
          adminId: admin.id,
          action: "UPDATE_SPACE",
          targetType: "SPACE",
          targetId: body.id,
          detailsJson: JSON.stringify(patch),
          createdAt: now,
        });
      });

      const [updatedSpace] = await db
        .select()
        .from(spaces)
        .where(eq(spaces.id, body.id))
        .limit(1);

      return NextResponse.json({ ok: true, space: updatedSpace });
    }

    if (body.target === "USER") {
      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.id, body.id))
        .limit(1);
      if (!existing) {
        return jsonError("User account not found.", 404);
      }

      if (body.id === admin.id && body.role && body.role !== "ADMIN") {
        return jsonError("Admins cannot demote their own role.", 403);
      }
      if (body.id === admin.id && body.status === "SUSPENDED") {
        return jsonError("Admins cannot suspend their own account.", 403);
      }

      const removingAdminPrivilege =
        existing.role === "ADMIN" &&
        ((body.role !== undefined && body.role !== "ADMIN") ||
          body.status === "SUSPENDED");
      if (removingAdminPrivilege) {
        const activeAdmins = await db
          .select()
          .from(users)
          .where(eq(users.role, "ADMIN"));
        const remaining = activeAdmins.filter(
          (u) => u.status === "ACTIVE" && u.id !== existing.id
        );
        if (remaining.length === 0) {
          return jsonError(
            "Cannot demote or suspend the last active administrator.",
            403
          );
        }
      }

      const patch: Record<string, unknown> = {};
      if (body.nidVerified !== undefined) {
        patch.nidVerified = body.nidVerified;
        if (body.kycStatus === undefined) {
          patch.kycStatus = body.nidVerified ? "VERIFIED" : "UNSUBMITTED";
        }
      }
      if (body.kycStatus !== undefined) {
        patch.kycStatus = body.kycStatus;
        if (body.nidVerified === undefined) {
          patch.nidVerified = body.kycStatus === "VERIFIED";
        }
      }
      if (body.kycNotes !== undefined) patch.kycNotes = body.kycNotes;
      if (body.subscriptionTier !== undefined) {
        patch.subscriptionTier = body.subscriptionTier;
      }
      if (body.role !== undefined) patch.role = body.role;
      if (body.status !== undefined) patch.status = body.status;

      if (Object.keys(patch).length === 0) {
        return jsonError("No user fields provided to update.", 400);
      }

      if (
        (body.status && body.status !== existing.status) ||
        (body.role && body.role !== existing.role)
      ) {
        patch.tokenVersion = existing.tokenVersion + 1;
      }
      patch.updatedAt = now;

      await db.transaction(async (tx) => {
        await tx.update(users).set(patch).where(eq(users.id, body.id));
        await tx.insert(adminAuditLogs).values({
          id: generateId("aud"),
          adminId: admin.id,
          action: "UPDATE_USER",
          targetType: "USER",
          targetId: body.id,
          detailsJson: JSON.stringify(patch),
          createdAt: now,
        });
      });

      const [updatedUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, body.id))
        .limit(1);

      return NextResponse.json({
        ok: true,
        user: updatedUser ? toPublicUser(updatedUser) : null,
      });
    }

    await db.transaction(async (tx) => {
      await upsertPlatformSettings({ [body.key]: body.value }, tx);
      await tx.insert(adminAuditLogs).values({
        id: generateId("aud"),
        adminId: admin.id,
        action: "UPDATE_SETTING",
        targetType: "SETTING",
        targetId: body.key,
        detailsJson: JSON.stringify({ key: body.key, value: body.value }),
        createdAt: now,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonError(err.message, err.status);
    }
    console.error("PATCH /api/admin/overview error:", err);
    return jsonError("Admin update failed.", 500);
  }
}
