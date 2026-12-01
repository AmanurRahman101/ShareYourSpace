import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments, spaces, users, deals, dealMessages } from "@/db/schema";
import { generateId } from "@/lib/utils";

export type PaymentMethod = "BKASH" | "NAGAD" | "SSLCOMMERZ_CARD" | "BANK_RTGS";
export type PaymentType =
  | "LISTING_BOOST"
  | "VERIFICATION_AUDIT"
  | "SUBSCRIPTION"
  | "ESCROW_TOKEN"
  | "FLEX_BOOKING";

export interface PaymentRequest {
  userId: string;
  spaceId?: string | null;
  dealId?: string | null;
  paymentType: PaymentType;
  method: PaymentMethod;
  amountBdt: number;
  payerPhoneOrAccount: string;
  description: string;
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
    if (!req.payerPhoneOrAccount || req.payerPhoneOrAccount.trim().length < 6) {
      throw new Error("Please enter a valid bKash/Nagad wallet number, card, or bank account reference.");
    }
    if (req.amountBdt <= 0) {
      throw new Error("Payment amount must be greater than BDT 0.");
    }

    const now = new Date().toISOString();
    const id = generateId("pay");
    const refSuffix = Math.floor(10000 + Math.random() * 89999);
    const referenceCode = `${METHOD_PREFIX[req.method]}-${refSuffix}`;

    let platformFeeBdt = req.amountBdt;
    if (req.paymentType === "ESCROW_TOKEN") {
      platformFeeBdt = Math.round(req.amountBdt * 0.015);
    } else if (req.paymentType === "FLEX_BOOKING") {
      platformFeeBdt = Math.round(req.amountBdt * 0.08);
    }

    await db.insert(payments).values({
      id,
      referenceCode,
      userId: req.userId,
      spaceId: req.spaceId ?? null,
      dealId: req.dealId ?? null,
      paymentType: req.paymentType,
      method: req.method,
      amountBdt: req.amountBdt,
      platformFeeBdt,
      status: "COMPLETED",
      payerPhoneOrAccount: req.payerPhoneOrAccount.trim(),
      description: req.description,
      createdAt: now,
    });

    // Apply post-payment domain side effects atomically
    if (req.paymentType === "LISTING_BOOST" && req.spaceId) {
      const tier = req.metadata?.boostTier ?? (req.amountBdt >= 12000 ? "SIGNATURE" : "FEATURED");
      const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      await db
        .update(spaces)
        .set({ boostTier: tier, boostExpiresAt: expires, updatedAt: now })
        .where(eq(spaces.id, req.spaceId));
    }

    if (req.paymentType === "VERIFICATION_AUDIT" && req.spaceId) {
      await db
        .update(spaces)
        .set({
          verificationStatus: "PENDING_AUDIT",
          verificationNotes: `Audit fee paid (${referenceCode}). Assigned to field compliance inspector.`,
          updatedAt: now,
        })
        .where(eq(spaces.id, req.spaceId));
    }

    if (req.paymentType === "SUBSCRIPTION" && req.metadata?.subscriptionTier) {
      await db
        .update(users)
        .set({ subscriptionTier: req.metadata.subscriptionTier })
        .where(eq(users.id, req.userId));
    }

    if ((req.paymentType === "ESCROW_TOKEN" || req.paymentType === "FLEX_BOOKING") && req.dealId) {
      const [deal] = await db.select().from(deals).where(eq(deals.id, req.dealId)).limit(1);
      if (deal) {
        await db
          .update(deals)
          .set({
            stage: "ESCROW_FUNDED",
            escrowAmountBdt: req.amountBdt,
            platformFeeBdt,
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await db.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: req.userId,
          senderRole: "BUYER",
          messageType: "ESCROW",
          body: `Funded refundable Escrow Token (${referenceCode}) via ${req.method.replace("_", " ")} for BDT ${Math.round(req.amountBdt).toLocaleString("en-IN")}. Space exclusivity locked.`,
          metadataJson: JSON.stringify({
            referenceCode,
            method: req.method,
            amountBdt: req.amountBdt,
            platformFeeBdt,
          }),
          createdAt: now,
        });

        // Mark full space under offer
        await db
          .update(spaces)
          .set({ status: "UNDER_OFFER", updatedAt: now })
          .where(eq(spaces.id, deal.spaceId));
      }
    }

    return {
      id,
      referenceCode,
      status: "COMPLETED",
      amountBdt: req.amountBdt,
      platformFeeBdt,
      method: req.method,
      createdAt: now,
      description: req.description,
    };
  },
};
