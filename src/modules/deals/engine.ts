import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { deals, dealMessages, spaces } from "@/db/schema";
import { generateId } from "@/lib/utils";
import type { PublicUser } from "@/modules/auth/session";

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

export async function createOrOpenDeal(params: {
  spaceId: string;
  buyer: PublicUser;
  requestedSqft: number;
  selectedUnitLabel?: string;
  offeredPriceBdt: number;
  message?: string;
  viewingDate?: string;
  viewingType?: "IN_PERSON" | "VIRTUAL_360";
}) {
  const [space] = await db
    .select()
    .from(spaces)
    .where(eq(spaces.id, params.spaceId))
    .limit(1);

  if (!space) throw new Error("Commercial space not found.");
  if (space.ownerId === params.buyer.id) {
    throw new Error("You cannot open a buyer deal room on your own listing.");
  }

  const now = new Date().toISOString();
  const id = generateId("deal");
  const codeNum = Math.floor(1000 + Math.random() * 8999);
  const dealCode = `SYS-2026-${codeNum}`;
  const stage = params.viewingDate ? "VIEWING_SCHEDULED" : "INQUIRY";

  await db.insert(deals).values({
    id,
    dealCode,
    spaceId: space.id,
    buyerId: params.buyer.id,
    sellerId: space.ownerId,
    stage,
    requestedSqft: params.requestedSqft || space.availableAreaSqft,
    selectedUnitLabel: params.selectedUnitLabel ?? space.floorNumber,
    offeredPriceBdt: params.offeredPriceBdt || space.priceAmountBdt,
    offeredAdvanceMonths: space.advanceMonths,
    proposedTermMonths: space.minLeaseMonths || 36,
    rentFreeFitoutDays: space.transactionType === "SHARE" ? 0 : 30,
    viewingDate: params.viewingDate ?? null,
    viewingType: params.viewingType ?? null,
    notes: params.message ?? null,
    createdAt: now,
    updatedAt: now,
  });

  await db
    .update(spaces)
    .set({ inquiriesCount: sql`${spaces.inquiriesCount} + 1` })
    .where(eq(spaces.id, space.id));

  await db.insert(dealMessages).values({
    id: generateId("msg"),
    dealId: id,
    senderId: params.buyer.id,
    senderRole: params.buyer.role,
    messageType: params.viewingDate ? "SYSTEM" : "CHAT",
    body:
      params.message?.trim() ||
      (params.viewingDate
        ? `Requested a ${params.viewingType === "VIRTUAL_360" ? "Virtual 360 Tour" : "Physical Site Inspection"} on ${params.viewingDate} for ${params.selectedUnitLabel || space.title}.`
        : `Opened Deal Room for ${space.title} (${params.requestedSqft.toLocaleString()} sqft).`),
    metadataJson: null,
    createdAt: now,
  });

  const [created] = await db.select().from(deals).where(eq(deals.id, id)).limit(1);
  return created;
}

export async function transitionDeal(
  dealId: string,
  actor: PublicUser,
  payload: DealTransitionPayload
) {
  const [deal] = await db.select().from(deals).where(eq(deals.id, dealId)).limit(1);
  if (!deal) throw new Error("Deal room not found.");

  const isParty =
    actor.id === deal.buyerId ||
    actor.id === deal.sellerId ||
    actor.role === "ADMIN";
  if (!isParty) throw new Error("Unauthorized access to this deal room.");

  const [space] = await db
    .select()
    .from(spaces)
    .where(eq(spaces.id, deal.spaceId))
    .limit(1);
  if (!space) throw new Error("Associated space not found.");

  const now = new Date().toISOString();
  const isSellerSide = actor.id === deal.sellerId || actor.role === "ADMIN";

  switch (payload.action) {
    case "SEND_MESSAGE": {
      if (!payload.message?.trim()) throw new Error("Message cannot be empty.");
      await db.insert(dealMessages).values({
        id: generateId("msg"),
        dealId: deal.id,
        senderId: actor.id,
        senderRole: actor.role,
        messageType: "CHAT",
        body: payload.message.trim(),
        metadataJson: null,
        createdAt: now,
      });
      await db.update(deals).set({ updatedAt: now }).where(eq(deals.id, deal.id));
      break;
    }

    case "SCHEDULE_VIEWING": {
      const dateStr = payload.viewingDate || new Date(Date.now() + 86400000 * 2).toISOString();
      const vType = payload.viewingType || "IN_PERSON";
      await db
        .update(deals)
        .set({
          stage: deal.stage === "INQUIRY" ? "VIEWING_SCHEDULED" : deal.stage,
          viewingDate: dateStr,
          viewingType: vType,
          updatedAt: now,
        })
        .where(eq(deals.id, deal.id));

      await db.insert(dealMessages).values({
        id: generateId("msg"),
        dealId: deal.id,
        senderId: actor.id,
        senderRole: actor.role,
        messageType: "SYSTEM",
        body: `Confirmed ${vType === "VIRTUAL_360" ? "Virtual 360 Walkthrough" : "On-Site Inspection"} for ${dateStr}.`,
        metadataJson: JSON.stringify({ viewingDate: dateStr, viewingType: vType }),
        createdAt: now,
      });
      break;
    }

    case "SIGN_NDA": {
      const signer = payload.ndaSignerName?.trim() || `${actor.name} (${actor.companyName || "Authorized Representative"})`;
      await db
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

      await db.insert(dealMessages).values({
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
      const price = payload.offeredPriceBdt ?? deal.offeredPriceBdt;
      const sqft = payload.requestedSqft ?? deal.requestedSqft;
      const adv = payload.offeredAdvanceMonths ?? deal.offeredAdvanceMonths;
      const term = payload.proposedTermMonths ?? deal.proposedTermMonths;
      const fitout = payload.rentFreeFitoutDays ?? deal.rentFreeFitoutDays;

      await db
        .update(deals)
        .set({
          stage: "LOI_SUBMITTED",
          requestedSqft: sqft,
          selectedUnitLabel: payload.selectedUnitLabel ?? deal.selectedUnitLabel,
          offeredPriceBdt: price,
          offeredAdvanceMonths: adv,
          proposedTermMonths: term,
          rentFreeFitoutDays: fitout,
          notes: payload.message ?? deal.notes,
          updatedAt: now,
        })
        .where(eq(deals.id, deal.id));

      await db.insert(dealMessages).values({
        id: generateId("msg"),
        dealId: deal.id,
        senderId: actor.id,
        senderRole: actor.role,
        messageType: "LOI",
        body:
          payload.message?.trim() ||
          `Submitted formal Digital Letter of Intent: ${sqft.toLocaleString()} sqft at BDT ${price.toLocaleString("en-IN")}, ${adv} mo advance, ${term} mo term, ${fitout}d rent-free fit-out.`,
        metadataJson: JSON.stringify({
          requestedSqft: sqft,
          offeredPriceBdt: price,
          offeredAdvanceMonths: adv,
          proposedTermMonths: term,
          rentFreeFitoutDays: fitout,
        }),
        createdAt: now,
      });
      break;
    }

    case "COUNTER_OFFER": {
      const price = payload.offeredPriceBdt ?? deal.offeredPriceBdt;
      const adv = payload.offeredAdvanceMonths ?? deal.offeredAdvanceMonths;
      const fitout = payload.rentFreeFitoutDays ?? deal.rentFreeFitoutDays;

      await db
        .update(deals)
        .set({
          stage: "COUNTERED",
          offeredPriceBdt: price,
          offeredAdvanceMonths: adv,
          rentFreeFitoutDays: fitout,
          updatedAt: now,
        })
        .where(eq(deals.id, deal.id));

      await db.insert(dealMessages).values({
        id: generateId("msg"),
        dealId: deal.id,
        senderId: actor.id,
        senderRole: actor.role,
        messageType: "COUNTER",
        body:
          payload.message?.trim() ||
          `Issued Counter-Offer: BDT ${price.toLocaleString("en-IN")}, ${adv} mo advance, ${fitout} days fit-out allowance.`,
        metadataJson: JSON.stringify({
          offeredPriceBdt: price,
          offeredAdvanceMonths: adv,
          rentFreeFitoutDays: fitout,
        }),
        createdAt: now,
      });
      break;
    }

    case "ACCEPT_OFFER": {
      if (!isSellerSide && deal.stage !== "COUNTERED") {
        throw new Error("Only the landlord/broker can accept an incoming LOI, or the buyer can accept a counter-offer.");
      }
      await db
        .update(deals)
        .set({ stage: "ACCEPTED", updatedAt: now })
        .where(eq(deals.id, deal.id));

      await db.insert(dealMessages).values({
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
      await db
        .update(deals)
        .set({ stage: "CLOSED_WON", updatedAt: now })
        .where(eq(deals.id, deal.id));

      const remaining = Math.max(0, space.availableAreaSqft - deal.requestedSqft);
      const nextSpaceStatus =
        space.transactionType === "SHARE" && remaining >= (space.minDivisibleSqft ?? 500)
          ? "ACTIVE"
          : space.transactionType === "BUY" || space.transactionType === "JV"
          ? "SOLD"
          : "LEASED";

      await db
        .update(spaces)
        .set({
          availableAreaSqft: remaining,
          status: nextSpaceStatus,
          updatedAt: now,
        })
        .where(eq(spaces.id, space.id));

      await db.insert(dealMessages).values({
        id: generateId("msg"),
        dealId: deal.id,
        senderId: actor.id,
        senderRole: actor.role,
        messageType: "SYSTEM",
        body: `Deal ${deal.dealCode} CLOSED! Commercial lease/sale executed and inventory updated (${nextSpaceStatus}).`,
        metadataJson: JSON.stringify({ nextSpaceStatus, remainingSqft: remaining }),
        createdAt: now,
      });
      break;
    }

    case "CANCEL_DEAL": {
      await db
        .update(deals)
        .set({ stage: "CANCELLED", updatedAt: now })
        .where(eq(deals.id, deal.id));

      await db.insert(dealMessages).values({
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

  const [updated] = await db.select().from(deals).where(eq(deals.id, deal.id)).limit(1);
  return updated;
}
