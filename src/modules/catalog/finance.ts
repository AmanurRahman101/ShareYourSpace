export interface FloorUnit {
  label: string;
  sqft: number;
  status: "AVAILABLE" | "LEASED" | "UNDER_OFFER";
  workstations?: number;
  tenantType?: string;
  monthlyBdt: number;
}

export interface SpaceDocument {
  name: string;
  size: string;
  type: string;
}

export interface CostBreakdownInput {
  transactionType: string;
  priceAmountBdt: number;
  priceUnit: string;
  areaSqft: number;
  advanceMonths: number;
  salamiAmountBdt: number;
  serviceChargePerSqftBdt: number;
  annualEscalationPct: number;
  estimatedCapRatePct: number;
  desksCount?: number;
  daysCount?: number;
}

export interface TrueOccupancyResult {
  isAcquisition: boolean;
  monthlyBaseRentBdt: number;
  monthlyServiceChargeBdt: number;
  monthlyTotalOutflowBdt: number;
  advanceDepositBdt: number;
  salamiBdt: number;
  totalUpfrontCashBdt: number;
  year1TotalBdt: number;
  year2TotalBdt: number;
  year3TotalBdt: number;
  threeYearTotalCommitmentBdt: number;
  estimatedRegStampDutyBdt: number;
  estimatedAnnualNoiBdt: number;
  impliedPaybackYears: number;
}

export function computeTrueOccupancyCost(input: CostBreakdownInput): TrueOccupancyResult {
  const isAcquisition = input.transactionType === "BUY" || input.transactionType === "JV";

  if (isAcquisition) {
    const purchasePrice =
      input.priceUnit === "TOTAL"
        ? input.priceAmountBdt
        : input.priceAmountBdt * input.areaSqft;
    const regDuty = purchasePrice * 0.11; // ~11% BD commercial deed stamp, VAT & registration benchmark
    const annualNoi = purchasePrice * ((input.estimatedCapRatePct || 8) / 100);
    const monthlyService = input.areaSqft * (input.serviceChargePerSqftBdt || 0);
    return {
      isAcquisition: true,
      monthlyBaseRentBdt: annualNoi / 12,
      monthlyServiceChargeBdt: monthlyService,
      monthlyTotalOutflowBdt: monthlyService,
      advanceDepositBdt: purchasePrice * 0.15, // Standard 15% Bayna / Signing Deposit
      salamiBdt: input.salamiAmountBdt || 0,
      totalUpfrontCashBdt: purchasePrice + regDuty,
      year1TotalBdt: annualNoi,
      year2TotalBdt: annualNoi * 1.05,
      year3TotalBdt: annualNoi * 1.1025,
      threeYearTotalCommitmentBdt: purchasePrice + regDuty,
      estimatedRegStampDutyBdt: regDuty,
      estimatedAnnualNoiBdt: annualNoi,
      impliedPaybackYears: annualNoi > 0 ? Number((purchasePrice / annualNoi).toFixed(1)) : 0,
    };
  }

  let monthlyBase = 0;
  if (input.priceUnit === "PER_SQFT_MO") {
    monthlyBase = input.priceAmountBdt * input.areaSqft;
  } else if (input.priceUnit === "PER_MONTH") {
    monthlyBase = input.priceAmountBdt;
  } else if (input.priceUnit === "PER_DESK_MO") {
    const desks = input.desksCount ?? Math.max(8, Math.round(input.areaSqft / 80));
    monthlyBase = input.priceAmountBdt * desks;
  } else if (input.priceUnit === "PER_DAY") {
    const days = input.daysCount ?? 15;
    monthlyBase = input.priceAmountBdt * days;
  } else {
    monthlyBase = input.priceAmountBdt;
  }

  const monthlyService = input.areaSqft * (input.serviceChargePerSqftBdt || 0);
  const monthlyTotal = monthlyBase + monthlyService;
  const advanceDeposit = monthlyBase * (input.advanceMonths || 0);
  const salami = input.salamiAmountBdt || 0;
  const totalUpfront = advanceDeposit + salami + monthlyTotal;

  const esc = 1 + (input.annualEscalationPct || 0) / 100;
  const y1 = monthlyTotal * 12;
  const y2 = (monthlyBase * esc + monthlyService) * 12;
  const y3 = (monthlyBase * esc * esc + monthlyService) * 12;

  return {
    isAcquisition: false,
    monthlyBaseRentBdt: monthlyBase,
    monthlyServiceChargeBdt: monthlyService,
    monthlyTotalOutflowBdt: monthlyTotal,
    advanceDepositBdt: advanceDeposit,
    salamiBdt: salami,
    totalUpfrontCashBdt: totalUpfront,
    year1TotalBdt: y1,
    year2TotalBdt: y2,
    year3TotalBdt: y3,
    threeYearTotalCommitmentBdt: y1 + y2 + y3 + salami,
    estimatedRegStampDutyBdt: 0,
    estimatedAnnualNoiBdt: y1,
    impliedPaybackYears: 0,
  };
}

export function getNormalizedMonthlyRentBdt(space: {
  priceAmountBdt: number;
  priceUnit: string;
  availableAreaSqft: number;
}): number {
  switch (space.priceUnit) {
    case "PER_SQFT_MO":
      return space.priceAmountBdt * space.availableAreaSqft;
    case "PER_MONTH":
      return space.priceAmountBdt;
    case "PER_DESK_MO":
      return space.priceAmountBdt * Math.max(8, Math.round(space.availableAreaSqft / 80));
    case "PER_DAY":
      return space.priceAmountBdt * 20;
    default:
      return space.priceAmountBdt;
  }
}

export interface CorridorSpotlight {
  id: string;
  name: string;
  nameBn: string;
  city: string;
  zoneQuery: string;
  tagline: string;
  avgRentSqftBdt: number;
  avgYieldPct: number;
  highlightMetric: string;
  image: string;
  lat: number;
  lng: number;
  zoom: number;
  pitch: number;
}

export const COMMERCIAL_CORRIDORS: CorridorSpotlight[] = [
  {
    id: "gulshan-banani",
    name: "Gulshan & Banani CBD",
    nameBn: "গুলশান ও বনানী সিবিডি",
    city: "Dhaka",
    zoneQuery: "Gulshan",
    tagline: "Dhaka's premier Grade-A corporate & diplomatic towers, luxury showrooms, and executive flex floors.",
    avgRentSqftBdt: 215,
    avgYieldPct: 8.1,
    highlightMetric: "100% LEED & Grade-A+",
    image: "/images/spaces/hero-gulshan-tower.jpg",
    lat: 23.7925,
    lng: 90.4112,
    zoom: 14.2,
    pitch: 52,
  },
  {
    id: "motijheel",
    name: "Motijheel Financial Core",
    nameBn: "মতিঝিল ফাইন্যান্সিয়াল কোর",
    city: "Dhaka",
    zoneQuery: "Motijheel",
    tagline: "Institutional banking & capital-markets hub newly supercharged by MRT Line-6 direct terminal access.",
    avgRentSqftBdt: 155,
    avgYieldPct: 8.4,
    highlightMetric: "240m to MRT-6 Terminal",
    image: "/images/spaces/office-motijheel-hq.jpg",
    lat: 23.7294,
    lng: 90.4188,
    zoom: 14.5,
    pitch: 50,
  },
  {
    id: "tejgaon",
    name: "Tejgaon Innovation Corridor",
    nameBn: "তেজগাঁও ইনোভেশন করিডোর",
    city: "Dhaka",
    zoneQuery: "Tejgaon",
    tagline: "High-ceiling adaptive commercial lofts linking Gulshan and Karwan Bazar at 40% sharper occupancy cost.",
    avgRentSqftBdt: 135,
    avgYieldPct: 8.8,
    highlightMetric: "14.5ft Loft Floorplates",
    image: "/images/spaces/office-tejgaon-tech.jpg",
    lat: 23.7712,
    lng: 90.4052,
    zoom: 14.3,
    pitch: 48,
  },
  {
    id: "gazipur-savar",
    name: "Gazipur & Savar Industrial Belt",
    nameBn: "গাজীপুর ও সাভার ইন্ডাস্ট্রিয়াল বেল্ট",
    city: "Gazipur",
    zoneQuery: "Gazipur",
    tagline: "LEED Platinum warehouses, 40ft container docks, RSC/DIFE factories, and shared 3PL distribution bays.",
    avgRentSqftBdt: 34,
    avgYieldPct: 9.7,
    highlightMetric: "60ft Container Highway Access",
    image: "/images/spaces/warehouse-gazipur-leed.jpg",
    lat: 23.9462,
    lng: 90.3827,
    zoom: 12.2,
    pitch: 42,
  },
  {
    id: "agrabad-ctg",
    name: "Agrabad Port District",
    nameBn: "আগ্রাবাদ পোর্ট ডিস্ট্রিক্ট",
    city: "Chattogram",
    zoneQuery: "Agrabad",
    tagline: "Gateway maritime trade towers and logistics hubs minutes from Chittagong Port gates.",
    avgRentSqftBdt: 125,
    avgYieldPct: 8.6,
    highlightMetric: "10 Min to Seaport Gates",
    image: "/images/spaces/tower-agrabad-ctg.jpg",
    lat: 22.3238,
    lng: 91.8124,
    zoom: 13.8,
    pitch: 48,
  },
];

// Authentic Dhaka Metro Rail MRT Line-6 coordinates for live map transit overlay
export const DHAKA_MRT_LINE_6 = [
  { name: "Uttara North MRT", lat: 23.8691, lng: 90.3676 },
  { name: "Uttara Center MRT", lat: 23.8599, lng: 90.3652 },
  { name: "Uttara South MRT", lat: 23.8458, lng: 90.3632 },
  { name: "Pallabi MRT", lat: 23.8261, lng: 90.3642 },
  { name: "Mirpur 10 MRT", lat: 23.8069, lng: 90.3687 },
  { name: "Agargaon MRT", lat: 23.7785, lng: 90.3801 },
  { name: "Farmgate MRT", lat: 23.7573, lng: 90.3899 },
  { name: "Karwan Bazar MRT", lat: 23.7509, lng: 90.3934 },
  { name: "Shahbagh MRT", lat: 23.7389, lng: 90.3958 },
  { name: "Motijheel MRT", lat: 23.7289, lng: 90.4177 },
];
