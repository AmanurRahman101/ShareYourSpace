export type MandateType = "OPEN" | "MANAGED_BROKERAGE" | "MANAGED_FLEX";
export type LeadPackId = "STARTER_5" | "DESK_15" | "AGENCY_40";
export type PartnerServiceType =
  | "INTERIOR_FITOUT"
  | "FIRE_NOC_COMPLIANCE"
  | "LEGAL_DEED_DRAFTING"
  | "COMMERCIAL_MOVING";

export const BD_VAT_RATE = 0.15;

export interface LeadCreditPack {
  id: LeadPackId;
  name: string;
  credits: number;
  multiplier: number;
  discountLabel: string;
  badge: string;
  description: string;
}

export const LEAD_CREDIT_PACKS: readonly LeadCreditPack[] = [
  {
    id: "STARTER_5",
    name: "Starter Lead Pack",
    credits: 5,
    multiplier: 0.8,
    discountLabel: "Save 20%",
    badge: "Solo Landlord / Broker",
    description: "Unlock 5 verified corporate buyer or direct landlord phone dossiers via bKash/Nagad.",
  },
  {
    id: "DESK_15",
    name: "Broker Desk Pack",
    credits: 15,
    multiplier: 2 / 3,
    discountLabel: "Save 33%",
    badge: "Most Popular in Dhaka",
    description: "Built for active Gulshan, Banani, Tejgaon, and Uttara brokerage desks.",
  },
  {
    id: "AGENCY_40",
    name: "Agency Volume Pack",
    credits: 40,
    multiplier: 0.5,
    discountLabel: "Save 50%",
    badge: "Lowest Cost / Lead",
    description: "High-volume lead unlocks for multi-corridor CRE teams and developers.",
  },
] as const;

export function getLeadPackById(id?: string | null): LeadCreditPack | null {
  if (!id) return null;
  return LEAD_CREDIT_PACKS.find((p) => p.id === id) ?? null;
}

export function getLeadPackPriceBdt(
  packId: LeadPackId,
  baseCreditPriceBdt = 500
): number {
  const pack = getLeadPackById(packId) ?? LEAD_CREDIT_PACKS[0];
  return Math.max(100, Math.round(pack.credits * baseCreditPriceBdt * pack.multiplier));
}

export const SUBSCRIPTION_QUOTAS = {
  FREE: {
    maxActiveListings: 3,
    monthlyBonusCredits: 0,
    label: "Owner Starter",
  },
  GROWTH_BROKER: {
    maxActiveListings: 25,
    monthlyBonusCredits: 15,
    label: "Growth Broker Pro",
  },
  DEVELOPER_PRO: {
    maxActiveListings: Number.POSITIVE_INFINITY,
    monthlyBonusCredits: 50,
    label: "Developer Tower Suite",
  },
} as const;

export interface PartnerServiceMeta {
  id: PartnerServiceType;
  title: string;
  subtitle: string;
  typicalBudgetRange: string;
  defaultBudgetBdt: number;
}

export const PARTNER_SERVICE_CATALOG: readonly PartnerServiceMeta[] = [
  {
    id: "INTERIOR_FITOUT",
    title: "Turnkey Office / Retail Fit-Out & MEP",
    subtitle: "Vetted Dhaka commercial architects, HVAC, partitions, and electrical substation contractors.",
    typicalBudgetRange: "৳1,800 – ৳3,200 / sqft",
    defaultBudgetBdt: 6_500_000,
  },
  {
    id: "FIRE_NOC_COMPLIANCE",
    title: "Fire Service NOC, Hydrant & DIFE Audit",
    subtitle: "End-to-end Fire Service & Civil Defence drawings, sprinklers, and DIFE compliance certification.",
    typicalBudgetRange: "৳1.5L – ৳8.5L",
    defaultBudgetBdt: 350_000,
  },
  {
    id: "LEGAL_DEED_DRAFTING",
    title: "Commercial Lease Deed & RJSC Vetting",
    subtitle: "Senior corporate real estate counsel for bilingual lease deeds, stamp duty, and sub-registrar filing.",
    typicalBudgetRange: "৳40K – ৳1.8L",
    defaultBudgetBdt: 85_000,
  },
  {
    id: "COMMERCIAL_MOVING",
    title: "Corporate IT Cabling & Relocation",
    subtitle: "Structured fiber cabling, access control, server room shift, and weekend corporate moving.",
    typicalBudgetRange: "৳1.2L – ৳6.0L",
    defaultBudgetBdt: 280_000,
  },
] as const;

export function maskBangladeshPhone(phone: string): string {
  const trimmed = (phone || "").trim();
  if (trimmed.length < 7) return "+880 1XXX-XXXXXX";
  const prefix = trimmed.slice(0, 7);
  const suffix = trimmed.slice(-2);
  return `${prefix}XX-XXXX${suffix}`;
}

export interface DealBrokerageInput {
  transactionType: string;
  priceUnit: string;
  offeredPriceBdt: number;
  requestedSqft: number;
  mandateType?: string | null;
  brokerageLeaseMonths?: number;
  brokerageSaleFeePct?: number;
  managedFlexSharePct?: number;
  partnerReferralFeePct?: number;
}

export interface DealBrokerageEconomics {
  grossDealBaseBdt: number;
  brokerageFeeBdt: number;
  vatAmountBdt: number;
  totalPayableWithVatBdt: number;
  estimatedFitoutBudgetBdt: number;
  estimatedPartnerReferralBdt: number;
  feeBasisLabel: string;
  isRecurringMonthly: boolean;
}

export function computeDealBrokerageEconomics(
  input: DealBrokerageInput
): DealBrokerageEconomics {
  const leaseMonths = input.brokerageLeaseMonths ?? 1.0;
  const salePct = input.brokerageSaleFeePct ?? 1.5;
  const flexSharePct = input.managedFlexSharePct ?? 18.0;
  const referralPct = input.partnerReferralFeePct ?? 4.0;

  const sqft = Math.max(100, Number(input.requestedSqft) || 1000);
  const price = Math.max(1, Number(input.offeredPriceBdt) || 1);

  let grossDealBaseBdt = price;
  if (input.priceUnit === "PER_SQFT_MO") {
    grossDealBaseBdt = Math.round(price * sqft);
  } else if (input.priceUnit === "PER_DAY") {
    grossDealBaseBdt = Math.round(price * 30);
  } else if (input.priceUnit === "PER_DESK_MO") {
    const estDesks = Math.max(1, Math.round(sqft / 65));
    grossDealBaseBdt = price >= 50000 ? Math.round(price) : Math.round(price * estDesks);
  } else {
    grossDealBaseBdt = Math.round(price);
  }

  let brokerageFeeBdt = 0;
  let feeBasisLabel = "";
  let isRecurringMonthly = false;

  if (input.transactionType === "BUY" || input.transactionType === "JV") {
    brokerageFeeBdt = Math.round(grossDealBaseBdt * (salePct / 100));
    feeBasisLabel = `${salePct}% Commercial Sale Mandate + 15% VAT (Mushak-6.3)`;
  } else if (
    input.transactionType === "SHARE" ||
    input.mandateType === "MANAGED_FLEX"
  ) {
    brokerageFeeBdt = Math.round(grossDealBaseBdt * (flexSharePct / 100));
    feeBasisLabel = `${flexSharePct}% Managed Flex Recurring Monthly Share + 15% VAT`;
    isRecurringMonthly = true;
  } else {
    brokerageFeeBdt = Math.round(grossDealBaseBdt * leaseMonths);
    feeBasisLabel = `${leaseMonths.toFixed(1).replace(/\.0$/, "")} Month Rent Mandate + 15% VAT (Mushak-6.3)`;
  }

  const vatAmountBdt = Math.round(brokerageFeeBdt * BD_VAT_RATE);
  const totalPayableWithVatBdt = brokerageFeeBdt + vatAmountBdt;
  const estimatedFitoutBudgetBdt = Math.round(sqft * 2200);
  const estimatedPartnerReferralBdt = Math.round(
    estimatedFitoutBudgetBdt * (referralPct / 100)
  );

  return {
    grossDealBaseBdt,
    brokerageFeeBdt,
    vatAmountBdt,
    totalPayableWithVatBdt,
    estimatedFitoutBudgetBdt,
    estimatedPartnerReferralBdt,
    feeBasisLabel,
    isRecurringMonthly,
  };
}
