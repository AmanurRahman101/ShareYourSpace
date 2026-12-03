import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { deals, dealMessages, spaces } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { generateId } from "@/lib/utils";
import type { PublicUser } from "@/modules/auth/session";
import { getPublicSettings } from "@/modules/settings/service";
import { computeDealBrokerageEconomics } from "@/modules/monetization/bd-model";

export type DealAction =
  | "SCHEDULE_VIEWING"
  | "SIGN_NDA"
  | "SUBMIT_LOI"
  | "COUNTER_OFFER"
  | "ACCEPT_OFFER"
  | "CLOSE_DEAL"
  | "CANCEL_DEAL"
  | "SEND_MESSAGE";

export interface DealTransitionPayload {
  action: DealAction;
  viewingDate?: string;
  viewingType?: "IN_PERSON" | "VIRTUAL_360";
  ndaSignerName?: string;
  requestedSqft?: number;
  selectedUnitLabel?: string;
  offeredPriceBdt?: number;
  offeredAdvanceMonths?: number;
  proposedTermMonths?: number;
  rentFreeFitoutDays?: number;
  message?: string;
}

const VIEWING_ALLOWED_STAGES = new Set([
  "INQUIRY",
  "VIEWING_SCHEDULED",
  "NDA_SIGNED",
  "LOI_SUBMITTED",
  "COUNTERED",
]);

const LOI_ALLOWED_STAGES = new Set([
  "INQUIRY",
  "VIEWING_SCHEDULED",
  "NDA_SIGNED",
  "LOI_SUBMITTED",
  "COUNTERED",
]);

const COUNTER_ALLOWED_STAGES = new Set([
  "INQUIRY",
  "VIEWING_SCHEDULED",
  "NDA_SIGNED",
  "LOI_SUBMITTED",
  "COUNTERED",
]);
const CLOSE_ALLOWED_STAGES = new Set(["ACCEPTED", "ESCROW_FUNDED"]);

export async function createOrOpenDeal(params: {
  spaceId: string;
  buyer: PublicUser;
  requestedSqft?: number;
  selectedUnitLabel?: string;
  offeredPriceBdt?: number;
  message?: string;
  viewingDate?: string;
  viewingType?: "IN_PERSON" | "VIRTUAL_360";
}) {
  return db.transaction(async (tx) => {
    const [space] = await tx
      .select()
      .from(spaces)
      .where(eq(spaces.id, params.spaceId))
      .limit(1);

    if (!space) {
      throw new DomainError("Commercial space not found.", 404);
    }
    if (space.status !== "ACTIVE") {
      throw new DomainError(
        "This commercial space is not currently accepting new inquiries.",
        400
      );
    }
    if (space.ownerId === params.buyer.id) {
      throw new DomainError(
        "You cannot open a buyer deal room on your own listing.",
        400
      );
    }

    const requestedSqft =
      params.requestedSqft !== undefined && params.requestedSqft > 0
        ? Math.round(params.requestedSqft)
        : space.availableAreaSqft > 0
        ? space.availableAreaSqft
        : space.totalAreaSqft;

    if (!Number.isFinite(requestedSqft) || requestedSqft <= 0) {
      throw new DomainError("Requested area must be greater than 0 sqft.", 400);
    }
    if (requestedSqft > space.totalAreaSqft) {
      throw new DomainError(
        `Requested area cannot exceed total space area (${space.totalAreaSqft} sqft).`,
        400
      );
    }

    const offeredPriceBdt =
      params.offeredPriceBdt !== undefined && params.offeredPriceBdt > 0
        ? params.offeredPriceBdt
        : space.priceAmountBdt;

    if (!Number.isFinite(offeredPriceBdt) || offeredPriceBdt <= 0) {
      throw new DomainError("Offered price must be greater than BDT 0.", 400);
    }

    const now = new Date().toISOString();
    const id = generateId("deal");
    const codeNum = Math.floor(1000 + Math.random() * 8999);
    const dealCode = `SYS-2026-${codeNum}`;
    const stage = params.viewingDate ? "VIEWING_SCHEDULED" : "INQUIRY";
    const settings = await getPublicSettings(tx);
    const econ = computeDealBrokerageEconomics({
      transactionType: space.transactionType,
      priceUnit: space.priceUnit,
      offeredPriceBdt,
      requestedSqft,
      mandateType: space.mandateType,
      brokerageLeaseMonths: settings.brokerage_lease_months,
      brokerageSaleFeePct: settings.brokerage_sale_fee_pct,
      managedFlexSharePct: settings.managed_flex_share_pct,
      partnerReferralFeePct: settings.partner_referral_fee_pct,
    });

    await tx.insert(deals).values({
      id,
      dealCode,
      spaceId: space.id,
      buyerId: params.buyer.id,
      sellerId: space.ownerId,
      stage,
      requestedSqft,
      selectedUnitLabel: params.selectedUnitLabel ?? space.floorNumber,
      offeredPriceBdt,
      offeredAdvanceMonths: space.advanceMonths,
      proposedTermMonths: space.minLeaseMonths || 36,
      rentFreeFitoutDays: space.transactionType === "SHARE" ? 0 : 30,
      viewingDate: params.viewingDate ?? null,
      viewingType: params.viewingType ?? null,
      mandateType: space.mandateType,
      brokerageFeeBdt: econ.brokerageFeeBdt,
      vatAmountBdt: econ.vatAmountBdt,
      commissionStatus: "PENDING",
      escrowStatus: "NONE",
      escrowReleasedAt: null,
      notes: params.message?.trim() || null,
      createdAt: now,
      updatedAt: now,
    });

    await tx
      .update(spaces)
      .set({ inquiriesCount: sql`${spaces.inquiriesCount} + 1` })
      .where(eq(spaces.id, space.id));

    await tx.insert(dealMessages).values({
      id: generateId("msg"),
      dealId: id,
      senderId: params.buyer.id,
      senderRole: params.buyer.role,
      messageType: params.viewingDate ? "SYSTEM" : "CHAT",
      body:
        params.message?.trim() ||
        (params.viewingDate
          ? `Requested a ${params.viewingType === "VIRTUAL_360" ? "Virtual 360 Tour" : "Physical Site Inspection"} on ${params.viewingDate} for ${params.selectedUnitLabel || space.title}.`
          : `Opened Deal Room for ${space.title} (${requestedSqft.toLocaleString()} sqft).`),
      metadataJson: null,
      createdAt: now,
    });

    const [created] = await tx
      .select()
      .from(deals)
      .where(eq(deals.id, id))
      .limit(1);
    return created;
  });
}

export async function transitionDeal(
  dealId: string,
  actor: PublicUser,
  payload: DealTransitionPayload
) {
  return db.transaction(async (tx) => {
    const [deal] = await tx
      .select()
      .from(deals)
      .where(eq(deals.id, dealId))
      .limit(1);
    if (!deal) {
      throw new DomainError("Deal room not found.", 404);
    }

    const isBuyer = actor.id === deal.buyerId;
    const isSeller = actor.id === deal.sellerId;
    const isAdmin = actor.role === "ADMIN";
    if (!isBuyer && !isSeller && !isAdmin) {
      throw new DomainError("Unauthorized access to this deal room.", 403);
    }

    const [space] = await tx
      .select()
      .from(spaces)
      .where(eq(spaces.id, deal.spaceId))
      .limit(1);
    if (!space) {
      throw new DomainError("Associated space not found.", 404);
    }

    if (deal.stage === "CANCELLED") {
      throw new DomainError(
        "Cancelled deal rooms cannot be modified or transitioned.",
        400
      );
    }

    if (deal.stage === "CLOSED_WON" && payload.action !== "SEND_MESSAGE") {
      throw new DomainError(
        "Closed deals cannot be transitioned to another stage.",
        400
      );
    }

    const now = new Date().toISOString();

    switch (payload.action) {
      case "SEND_MESSAGE": {
        const msg = payload.message?.trim();
        if (!msg) {
          throw new DomainError("Message cannot be empty.", 400);
        }
        if (msg.length > 2000) {
          throw new DomainError(
            "Message cannot exceed 2000 characters.",
            400
          );
        }
        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "CHAT",
          body: msg,
          metadataJson: null,
          createdAt: now,
        });
        await tx
          .update(deals)
          .set({ updatedAt: now })
          .where(eq(deals.id, deal.id));
        break;
      }

      case "SCHEDULE_VIEWING": {
        if (!VIEWING_ALLOWED_STAGES.has(deal.stage)) {
          throw new DomainError(
            `Viewings cannot be scheduled while deal is in ${deal.stage} stage.`,
            400
          );
        }
        const dateStr =
          payload.viewingDate ||
          new Date(Date.now() + 86400000 * 2).toISOString();
        const vType = payload.viewingType || "IN_PERSON";
        await tx
          .update(deals)
          .set({
            stage:
              deal.stage === "INQUIRY" ? "VIEWING_SCHEDULED" : deal.stage,
            viewingDate: dateStr,
            viewingType: vType,
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "SYSTEM",
          body: `Confirmed ${vType === "VIRTUAL_360" ? "Virtual 360 Walkthrough" : "On-Site Inspection"} for ${dateStr}.`,
          metadataJson: JSON.stringify({
            viewingDate: dateStr,
            viewingType: vType,
          }),
          createdAt: now,
        });
        break;
      }

      case "SIGN_NDA": {
        if (!isBuyer && !isAdmin) {
          throw new DomainError(
            "Only the prospective buyer/tenant or an admin can execute the buyer NDA.",
            403
          );
        }
        const signer =
          payload.ndaSignerName?.trim() ||
          `${actor.name} (${actor.companyName || "Authorized Representative"})`;
        await tx
          .update(deals)
          .set({
            stage:
              deal.stage === "INQUIRY" || deal.stage === "VIEWING_SCHEDULED"
                ? "NDA_SIGNED"
                : deal.stage,
            ndaSignedAt: now,
            ndaSignerName: signer,
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "NDA",
          body: `Executed 1-Click Mutual Digital NDA as ${signer}. Legal & RAJUK Document Vault unlocked.`,
          metadataJson: JSON.stringify({ signer, signedAt: now }),
          createdAt: now,
        });
        break;
      }

      case "SUBMIT_LOI": {
        if (!isBuyer && !isAdmin) {
          throw new DomainError(
            "Only the prospective buyer/tenant or an admin can submit a Letter of Intent.",
            403
          );
        }
        if (!LOI_ALLOWED_STAGES.has(deal.stage)) {
          throw new DomainError(
            `Cannot submit a Letter of Intent from ${deal.stage} stage.`,
            400
          );
        }

        const price = payload.offeredPriceBdt ?? deal.offeredPriceBdt;
        const sqft = payload.requestedSqft ?? deal.requestedSqft;
        const adv = payload.offeredAdvanceMonths ?? deal.offeredAdvanceMonths;
        const term = payload.proposedTermMonths ?? deal.proposedTermMonths;
        const fitout = payload.rentFreeFitoutDays ?? deal.rentFreeFitoutDays;

        if (!Number.isFinite(price) || price <= 0) {
          throw new DomainError("Offered price must be greater than BDT 0.", 400);
        }
        if (!Number.isFinite(sqft) || sqft <= 0 || sqft > space.totalAreaSqft) {
          throw new DomainError(
            `Requested area must be between 1 and ${space.totalAreaSqft} sqft.`,
            400
          );
        }
        if (adv < 0 || term < 0 || fitout < 0) {
          throw new DomainError("LOI terms cannot contain negative values.", 400);
        }

        const settings = await getPublicSettings(tx);
        const econ = computeDealBrokerageEconomics({
          transactionType: space.transactionType,
          priceUnit: space.priceUnit,
          offeredPriceBdt: price,
          requestedSqft: Math.round(sqft),
          mandateType: deal.mandateType || space.mandateType,
          brokerageLeaseMonths: settings.brokerage_lease_months,
          brokerageSaleFeePct: settings.brokerage_sale_fee_pct,
          managedFlexSharePct: settings.managed_flex_share_pct,
          partnerReferralFeePct: settings.partner_referral_fee_pct,
        });

        await tx
          .update(deals)
          .set({
            stage: "LOI_SUBMITTED",
            requestedSqft: Math.round(sqft),
            selectedUnitLabel: payload.selectedUnitLabel ?? deal.selectedUnitLabel,
            offeredPriceBdt: price,
            offeredAdvanceMonths: Math.round(adv),
            proposedTermMonths: Math.round(term),
            rentFreeFitoutDays: Math.round(fitout),
            brokerageFeeBdt: econ.brokerageFeeBdt,
            vatAmountBdt: econ.vatAmountBdt,
            notes: payload.message?.trim() ?? deal.notes,
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "LOI",
          body:
            payload.message?.trim() ||
            `Submitted formal Digital Letter of Intent: ${Math.round(sqft).toLocaleString()} sqft at BDT ${price.toLocaleString("en-IN")}, ${Math.round(adv)} mo advance, ${Math.round(term)} mo term, ${Math.round(fitout)}d rent-free fit-out.`,
          metadataJson: JSON.stringify({
            requestedSqft: Math.round(sqft),
            offeredPriceBdt: price,
            offeredAdvanceMonths: Math.round(adv),
            proposedTermMonths: Math.round(term),
            rentFreeFitoutDays: Math.round(fitout),
          }),
          createdAt: now,
        });
        break;
      }

      case "COUNTER_OFFER": {
        if (!isSeller && !isAdmin) {
          throw new DomainError(
            "Only the property owner/broker or an admin can issue a counter-offer.",
            403
          );
        }
        if (!COUNTER_ALLOWED_STAGES.has(deal.stage)) {
          throw new DomainError(
            `Counter-offer is only valid after an LOI is submitted (current stage: ${deal.stage}).`,
            400
          );
        }

        const price = payload.offeredPriceBdt ?? deal.offeredPriceBdt;
        const adv = payload.offeredAdvanceMonths ?? deal.offeredAdvanceMonths;
        const fitout = payload.rentFreeFitoutDays ?? deal.rentFreeFitoutDays;

        if (!Number.isFinite(price) || price <= 0) {
          throw new DomainError(
            "Counter-offer price must be greater than BDT 0.",
            400
          );
        }
        if (adv < 0 || fitout < 0) {
          throw new DomainError(
            "Counter-offer terms cannot contain negative values.",
            400
          );
        }

        await tx
          .update(deals)
          .set({
            stage: "COUNTERED",
            offeredPriceBdt: price,
            offeredAdvanceMonths: Math.round(adv),
            rentFreeFitoutDays: Math.round(fitout),
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "COUNTER",
          body:
            payload.message?.trim() ||
            `Issued Counter-Offer: BDT ${price.toLocaleString("en-IN")}, ${Math.round(adv)} mo advance, ${Math.round(fitout)} days fit-out allowance.`,
          metadataJson: JSON.stringify({
            offeredPriceBdt: price,
            offeredAdvanceMonths: Math.round(adv),
            rentFreeFitoutDays: Math.round(fitout),
          }),
          createdAt: now,
        });
        break;
      }

      case "ACCEPT_OFFER": {
        if (deal.stage !== "LOI_SUBMITTED" && deal.stage !== "COUNTERED") {
          throw new DomainError(
            `Offer can only be accepted from LOI_SUBMITTED or COUNTERED stage (current: ${deal.stage}).`,
            400
          );
        }

        if (deal.stage === "LOI_SUBMITTED" && !isSeller && !isAdmin) {
          throw new DomainError(
            "Only the landlord/broker or an admin can accept an incoming LOI.",
            403
          );
        }

        if (deal.stage === "COUNTERED" && !isBuyer && !isSeller && !isAdmin) {
          throw new DomainError(
            "Only a party to this deal room or an admin can accept negotiated terms.",
            403
          );
        }

        const acceptSettings = await getPublicSettings(tx);
        const acceptEcon = computeDealBrokerageEconomics({
          transactionType: space.transactionType,
          priceUnit: space.priceUnit,
          offeredPriceBdt: deal.offeredPriceBdt,
          requestedSqft: deal.requestedSqft,
          mandateType: deal.mandateType || space.mandateType,
          brokerageLeaseMonths: acceptSettings.brokerage_lease_months,
          brokerageSaleFeePct: acceptSettings.brokerage_sale_fee_pct,
          managedFlexSharePct: acceptSettings.managed_flex_share_pct,
          partnerReferralFeePct: acceptSettings.partner_referral_fee_pct,
        });

        await tx
          .update(deals)
          .set({
            stage: "ACCEPTED",
            brokerageFeeBdt: acceptEcon.brokerageFeeBdt,
            vatAmountBdt: acceptEcon.vatAmountBdt,
            commissionStatus:
              deal.commissionStatus === "COLLECTED" ? "COLLECTED" : "INVOICED",
            updatedAt: now,
          })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "SYSTEM",
          body: `Commercial terms formally accepted by ${actor.name}. Ready for Refundable Token Escrow funding.`,
          metadataJson: null,
          createdAt: now,
        });
        break;
      }

      case "CLOSE_DEAL": {
        if (!isSeller && !isAdmin) {
          throw new DomainError(
            "Only the property owner/broker or an admin can close this deal.",
            403
          );
        }
        if (!CLOSE_ALLOWED_STAGES.has(deal.stage)) {
          throw new DomainError(
            `Deal must be ACCEPTED or ESCROW_FUNDED before closing (current: ${deal.stage}).`,
            400
          );
        }

        await tx
          .update(deals)
          .set({ stage: "CLOSED_WON", updatedAt: now })
          .where(eq(deals.id, deal.id));

        const remaining = Math.max(0, space.availableAreaSqft - deal.requestedSqft);
        const nextSpaceStatus =
          space.transactionType === "SHARE" &&
          remaining >= (space.minDivisibleSqft ?? 500)
            ? "ACTIVE"
            : space.transactionType === "BUY" || space.transactionType === "JV"
            ? "SOLD"
            : "LEASED";

        await tx
          .update(spaces)
          .set({
            availableAreaSqft: remaining,
            status: nextSpaceStatus,
            updatedAt: now,
          })
          .where(eq(spaces.id, space.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "SYSTEM",
          body: `Deal ${deal.dealCode} CLOSED! Commercial lease/sale executed and inventory updated (${nextSpaceStatus}).`,
          metadataJson: JSON.stringify({
            nextSpaceStatus,
            remainingSqft: remaining,
          }),
          createdAt: now,
        });
        break;
      }

      case "CANCEL_DEAL": {
        if (deal.stage === "ESCROW_FUNDED" && !isAdmin) {
          throw new DomainError(
            "Escrow-funded deals require admin review to cancel or refund.",
            403
          );
        }

        await tx
          .update(deals)
          .set({ stage: "CANCELLED", updatedAt: now })
          .where(eq(deals.id, deal.id));

        await tx.insert(dealMessages).values({
          id: generateId("msg"),
          dealId: deal.id,
          senderId: actor.id,
          senderRole: actor.role,
          messageType: "SYSTEM",
          body: payload.message?.trim() || `Deal withdrawn by ${actor.name}.`,
          metadataJson: null,
          createdAt: now,
        });
        break;
      }
    }

    const [updated] = await tx
      .select()
      .from(deals)
      .where(eq(deals.id, deal.id))
      .limit(1);
    return updated;
  });
}
