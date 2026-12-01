import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments, spaces, users, deals, dealMessages } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { generateId } from "@/lib/utils";
import type { PublicUser } from "@/modules/auth/session";
import { getPublicSettings } from "@/modules/settings/service";

export type PaymentMethod = "BKASH" | "NAGAD" | "SSLCOMMERZ_CARD" | "BANK_RTGS";
export type PaymentType =
  | "LISTING_BOOST"
  | "VERIFICATION_AUDIT"
  | "SUBSCRIPTION"
  | "ESCROW_TOKEN"
  | "FLEX_BOOKING";

export interface PaymentRequest {
  actor: PublicUser;
  userId?: string;
  spaceId?: string | null;
  dealId?: string | null;
  paymentType: PaymentType;
  method: PaymentMethod;
  amountBdt?: number;
  payerPhoneOrAccount: string;
  description?: string;
  metadata?: {
    boostTier?: "FEATURED" | "SIGNATURE";
    subscriptionTier?: "GROWTH_BROKER" | "DEVELOPER_PRO";
  };
}

export interface PaymentReceipt {
  id: string;
  referenceCode: string;
  status: "COMPLETED";
  amountBdt: number;
  platformFeeBdt: number;
  payoutStatus: "NA" | "HELD" | "RELEASED" | "REFUNDED";
  payoutAmountBdt: number;
  method: PaymentMethod;
  createdAt: string;
  description: string;
}

const METHOD_PREFIX: Record<PaymentMethod, string> = {
  BKASH: "SYS-BK",
  NAGAD: "SYS-NG",
  SSLCOMMERZ_CARD: "SYS-SSL",
  BANK_RTGS: "SYS-RTGS",
};

export interface PaymentGateway {
  charge(req: PaymentRequest): Promise<PaymentReceipt>;
}

/**
 * Local deterministic Bangladesh Payment Gateway Adapter.
 * Swappable seam for live bKash Tokenized Checkout, Nagad Merchant API, and SSLCommerz IPN.
 */
export const bangladeshPaymentGateway: PaymentGateway = {
  async charge(req: PaymentRequest): Promise<PaymentReceipt> {
    const actor = req.actor;
    const payerRef = req.payerPhoneOrAccount?.trim() ?? "";
    if (payerRef.length < 6) {
      throw new DomainError(
        "Please enter a valid bKash/Nagad wallet number, card, or bank account reference.",
        400
      );
    }

    return db.transaction(async (tx) => {
      const settings = await getPublicSettings(tx);
      const now = new Date().toISOString();
      const id = generateId("pay");
      const refSuffix = Math.floor(10000 + Math.random() * 89999);
      const referenceCode = `${METHOD_PREFIX[req.method]}-${refSuffix}`;

      let authoritativeAmountBdt = 0;
      let platformFeeBdt = 0;
      let payoutStatus: "NA" | "HELD" = "NA";
      let payoutAmountBdt = 0;
      let payoutUpdatedAt: string | null = null;
      let resolvedSpaceId: string | null = req.spaceId ?? null;
      let resolvedDealId: string | null = req.dealId ?? null;
      let description =
        req.description?.trim() || "ShareYourSpace Transaction";

      if (req.paymentType === "LISTING_BOOST") {
        if (!req.spaceId) {
          throw new DomainError(
            "spaceId is required for listing boost payments.",
            400
          );
        }
        const [space] = await tx
          .select()
          .from(spaces)
          .where(eq(spaces.id, req.spaceId))
          .limit(1);
        if (!space) {
          throw new DomainError("Commercial space not found.", 404);
        }
        if (space.ownerId !== actor.id && actor.role !== "ADMIN") {
          throw new DomainError(
            "Forbidden: you can only boost your own commercial listings.",
            403
          );
        }

        const tier =
          req.metadata?.boostTier === "SIGNATURE" ? "SIGNATURE" : "FEATURED";
        authoritativeAmountBdt =
          tier === "SIGNATURE"
            ? settings.signature_boost_price_bdt
            : settings.featured_boost_price_bdt;
        platformFeeBdt = authoritativeAmountBdt;
        resolvedSpaceId = space.id;
        resolvedDealId = null;
        if (!req.description?.trim()) {
          description = `${tier === "SIGNATURE" ? "Signature Corridor Spotlight" : "Featured Search Boost"} — ${space.title}`;
        }

        const expires = new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000
        ).toISOString();
        await tx
          .update(spaces)
          .set({ boostTier: tier, boostExpiresAt: expires, updatedAt: now })
          .where(eq(spaces.id, space.id));
      } else if (req.paymentType === "VERIFICATION_AUDIT") {
        if (!req.spaceId) {
          throw new DomainError(
            "spaceId is required for verification audit payments.",
            400
          );
        }
        const [space] = await tx
          .select()
          .from(spaces)
          .where(eq(spaces.id, req.spaceId))
          .limit(1);
        if (!space) {
          throw new DomainError("Commercial space not found.", 404);
        }
        if (space.ownerId !== actor.id && actor.role !== "ADMIN") {
          throw new DomainError(
            "Forbidden: you can only request verification audits for your own listings.",
            403
          );
        }

        authoritativeAmountBdt = settings.verification_audit_price_bdt;
        platformFeeBdt = authoritativeAmountBdt;
        resolvedSpaceId = space.id;
        resolvedDealId = null;
        if (!req.description?.trim()) {
          description = `ShareYourSpace Verified Legal & Fire Audit — ${space.title}`;
        }

        await tx
          .update(spaces)
          .set({
            verificationStatus: "PENDING_AUDIT",
            verificationNotes: `Audit fee paid (${referenceCode}). Assigned to field compliance inspector.`,
            updatedAt: now,
          })
          .where(eq(spaces.id, space.id));
      } else if (req.paymentType === "SUBSCRIPTION") {
        const tier = req.metadata?.subscriptionTier;
        if (tier !== "GROWTH_BROKER" && tier !== "DEVELOPER_PRO") {
          throw new DomainError(
            "A valid subscriptionTier (GROWTH_BROKER or DEVELOPER_PRO) is required.",
            400
          );
        }
        authoritativeAmountBdt = tier === "DEVELOPER_PRO" ? 24999 : 4999;
        platformFeeBdt = authoritativeAmountBdt;
        resolvedSpaceId = null;
        resolvedDealId = null;
        if (!req.description?.trim()) {
          description = `${tier === "DEVELOPER_PRO" ? "Developer Tower Suite Pro" : "Growth Broker Pro"} Subscription`;
        }

        await tx
          .update(users)
          .set({ subscriptionTier: tier, updatedAt: now })
          .where(eq(users.id, actor.id));
      } else {
        // ESCROW_TOKEN or FLEX_BOOKING
        if (!req.dealId) {
          throw new DomainError(
            "dealId is required for escrow or flex booking payments.",
            400
          );
        }
        const [deal] = await tx
          .select()
          .from(deals)
          .where(eq(deals.id, req.dealId))
          .limit(1);
        if (!deal) {
          throw new DomainError("Deal room not found.", 404);
        }
        if (deal.buyerId !== actor.id && actor.role !== "ADMIN") {
          throw new DomainError(
            "Forbidden: only the deal buyer or an admin can fund escrow.",
            403
          );
        }
        if (deal.stage !== "ACCEPTED") {
          throw new DomainError(
            `Deal terms must be ACCEPTED before funding escrow (current stage: ${deal.stage}).`,
            400
          );
        }
        if (req.spaceId && req.spaceId !== deal.spaceId) {
          throw new DomainError(
            "Provided spaceId does not match the target deal room.",
            400
          );
        }

        const [space] = await tx
          .select()
          .from(spaces)
          .where(eq(spaces.id, deal.spaceId))
          .limit(1);
        if (!space) {
          throw new DomainError("Associated commercial space not found.", 404);
        }

        authoritativeAmountBdt =
          req.paymentType === "FLEX_BOOKING"
            ? Math.max(50000, deal.offeredPriceBdt)
            : 150000;

        const feePct =
          req.paymentType === "FLEX_BOOKING"
            ? settings.flex_booking_fee_pct
            : settings.escrow_fee_pct;
        platformFeeBdt = Math.round(authoritativeAmountBdt * (feePct / 100));
        payoutStatus = "HELD";
        payoutAmountBdt = Math.max(
          0,
          Math.round(authoritativeAmountBdt - platformFeeBdt)
        );
        payoutUpdatedAt = now;
        resolvedSpaceId = deal.spaceId;
        resolvedDealId = deal.id;

        if (!req.description?.trim()) {
          description = `${req.paymentType === "FLEX_BOOKING" ? "Flex Booking Deposit" : "Escrow Token"} — ${deal.dealCode}`;
        }

        await tx
          .update(deals)
          .set({
            stage: "ESCROW_FUNDED",
            escrowAmountBdt: authoritativeAmountBdt,
            platformFeeBdt,
            escrowStatus: "HELD",
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "ESCROW",
          body: `Funded refundable Escrow Token (${referenceCode}) via ${req.method.replace("_", " ")} for BDT ${Math.round(authoritativeAmountBdt).toLocaleString("en-IN")}. Space exclusivity locked.`,
          metadataJson: JSON.stringify({
            referenceCode,
            method: req.method,
            amountBdt: authoritativeAmountBdt,
            platformFeeBdt,
          }),
          createdAt: now,
        });

        await tx
          .update(spaces)
          .set({ status: "UNDER_OFFER", updatedAt: now })
          .where(eq(spaces.id, deal.spaceId));
      }

      await tx.insert(payments).values({
        id,
        referenceCode,
        userId: actor.id,
        spaceId: resolvedSpaceId,
        dealId: resolvedDealId,
        paymentType: req.paymentType,
        method: req.method,
        amountBdt: authoritativeAmountBdt,
        platformFeeBdt,
        status: "COMPLETED",
        payoutStatus,
        payoutAmountBdt,
        payoutUpdatedAt,
        payerPhoneOrAccount: payerRef,
        description,
        createdAt: now,
      });

      return {
        id,
        referenceCode,
        status: "COMPLETED",
        amountBdt: authoritativeAmountBdt,
        platformFeeBdt,
        payoutStatus,
        payoutAmountBdt,
        method: req.method,
        createdAt: now,
        description,
      };
    });
  },
};
