import path from "node:path";

export const PROJECT_ROOT = path.resolve(import.meta.dirname, "..", "..");

export const DEFAULT_DEMO_PASSWORD = String.fromCharCode(68, 101, 109, 111, 64, 50, 48, 50, 54); // "Demo@2026"

export const SEEDED_USERS = {
  BUYER: {
    id: "usr-buyer-1",
    name: "Farhan Mahmud",
    email: "buyer@shareyourspace.bd",
    password: DEFAULT_DEMO_PASSWORD,
    role: "BUYER",
    companyName: "Pathway FinTech Bangladesh Ltd.",
    subscriptionTier: "FREE",
  },
  SELLER: {
    id: "usr-seller-1",
    name: "Nadia Rahman Chowdhury",
    email: "landlord@shareyourspace.bd",
    password: DEFAULT_DEMO_PASSWORD,
    role: "SELLER",
    companyName: "Chowdhury Commercial Holdings",
    subscriptionTier: "DEVELOPER_PRO",
  },
  BROKER: {
    id: "usr-broker-1",
    name: "Tanvir Ahmed Siddiqui",
    email: "broker@shareyourspace.bd",
    password: DEFAULT_DEMO_PASSWORD,
    role: "BROKER",
    companyName: "Meridian CRE Advisory Dhaka",
    subscriptionTier: "GROWTH_BROKER",
  },
  ADMIN: {
    id: "usr-admin-1",
    name: "Rafiqul Islam",
    email: "admin@shareyourspace.bd",
    password: DEFAULT_DEMO_PASSWORD,
    role: "ADMIN",
    companyName: "ShareYourSpace Bangladesh",
    subscriptionTier: "DEVELOPER_PRO",
  },
};

export const SEEDED_SPACES = {
  GULSHAN_CREST: {
    id: "spc-gulshan-crest",
    slug: "gulshan-avenue-glass-crest-tower-floor-14",
    ownerId: "usr-seller-1",
    transactionType: "LEASE",
    category: "OFFICE",
    verificationStatus: "VERIFIED",
    boostTier: "SIGNATURE",
    ndaRequiredForDocs: true,
    priceAmountBdt: 235,
  },
  BANANI_PENTHOUSE: {
    id: "spc-banani-penthouse",
    slug: "banani-kemal-atatuk-executive-penthouse-suite",
    ownerId: "usr-seller-1",
    transactionType: "RENT",
    category: "OFFICE",
    verificationStatus: "VERIFIED",
    boostTier: "FEATURED",
    ndaRequiredForDocs: false,
  },
  GULSHAN_FLEX_SHARE: {
    id: "spc-gulshan-flex-share",
    slug: "gulshan-1-shared-executive-floor-flex-suites",
    ownerId: "usr-seller-1",
    transactionType: "SHARE",
    category: "COWORKING",
    verificationStatus: "VERIFIED",
    boostTier: "SIGNATURE",
  },
  GAZIPUR_WAREHOUSE: {
    id: "spc-gazipur-leed-warehouse",
    slug: "gazipur-sreepur-leed-gold-logistics-fulfillment-park",
    ownerId: "usr-broker-1",
    transactionType: "LEASE",
    category: "WAREHOUSE",
    verificationStatus: "VERIFIED",
    boostTier: "FEATURED",
  },
  MOTIJHEEL_HQ_SALE: {
    id: "spc-motijheel-hq-sale",
    slug: "motijheel-dilkusha-bank-headquarters-investment-floor",
    ownerId: "usr-broker-1",
    transactionType: "BUY",
    category: "OFFICE",
    verificationStatus: "VERIFIED",
    boostTier: "SIGNATURE",
  },
  NARAYANGANJ_INDUSTRIAL: {
    id: "spc-narayanganj-industrial",
    slug: "narayanganj-fatullah-shared-fulfillment-warehouse",
    ownerId: "usr-broker-1",
    transactionType: "SHARE",
    category: "WAREHOUSE",
    verificationStatus: "PENDING_AUDIT",
    boostTier: "STANDARD",
  },
  SYLHET_RETAIL: {
    id: "spc-sylhet-zindabazar-retail",
    slug: "sylhet-zindabazar-galleria-flagship-retail-floor",
    ownerId: "usr-broker-1",
    transactionType: "RENT",
    category: "RETAIL",
    verificationStatus: "PENDING_AUDIT",
    boostTier: "STANDARD",
  },
};

export const SEEDED_DEALS = {
  LOI_GULSHAN: {
    id: "deal-sys-101",
    dealCode: "SYS-2026-0101",
    spaceId: "spc-gulshan-crest",
    buyerId: "usr-buyer-1",
    sellerId: "usr-seller-1",
    stage: "LOI_SUBMITTED",
  },
  ACCEPTED_FLEX: {
    id: "deal-sys-102",
    dealCode: "SYS-2026-0102",
    spaceId: "spc-gulshan-flex-share",
    buyerId: "usr-buyer-1",
    sellerId: "usr-seller-1",
    stage: "ACCEPTED",
  },
};

export const SEEDED_PAYMENTS = [
  { id: "pay-1", referenceCode: "SYS-BK-88412", userId: "usr-seller-1", amountBdt: 15000, method: "BKASH" },
  { id: "pay-2", referenceCode: "SYS-SSL-90214", userId: "usr-seller-1", amountBdt: 18500, method: "SSLCOMMERZ_CARD" },
  { id: "pay-3", referenceCode: "SYS-NG-77105", userId: "usr-broker-1", amountBdt: 4999, method: "NAGAD" },
  { id: "pay-4", referenceCode: "SYS-RTGS-55190", userId: "usr-seller-1", amountBdt: 24999, method: "BANK_RTGS" },
];

export const DEFAULT_SETTINGS = {
  featured_boost_price_bdt: 5000,
  signature_boost_price_bdt: 15000,
  verification_audit_price_bdt: 12500,
  escrow_fee_pct: 1.5,
  flex_booking_fee_pct: 8.0,
  usd_exchange_rate: 121.5,
};

export function makeValidSpacePayload(overrides = {}) {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  return {
    title: `Banani Executive E2E Suite ${uniqueSuffix}`,
    titleBn: `বনানী এক্সিকিউটিভ ই২ই স্যুইট ${uniqueSuffix}`,
    summary: "Grade-A commercial floorplate with 500 KVA substation, fire NOC, and MRT-6 proximity.",
    description:
      "Full commercial floorplate with raised flooring, twin high-speed elevators, 100% generator backup, RAJUK commercial occupancy clearance, and dedicated visitor parking bays.",
    transactionType: "LEASE",
    category: "OFFICE",
    city: "Dhaka",
    zone: "Banani",
    address: "Road 11, Block F, Banani, Dhaka 1213",
    lat: 23.7937,
    lng: 90.4066,
    nearestMrtStation: "Banani / Kemal Ataturk",
    mrtDistanceMeters: 520,
    totalAreaSqft: 4500,
    minDivisibleSqft: 2250,
    floorNumber: "Level 9",
    totalFloors: 14,
    buildingGrade: "A+",
    powerLoadKva: 500,
    generatorBackupPct: 100,
    parkingSlots: 6,
    approachRoadWidthFt: 60,
    ceilingHeightFt: 12,
    liftsCount: 3,
    amenities: ["100% Backup Generator", "Fire Hydrant & Sprinklers", "24/7 Security"],
    heroImage: "/images/spaces/gulshan-office-1.jpg",
    priceAmountBdt: 175,
    priceUnit: "PER_SQFT_MO",
    advanceMonths: 6,
    salamiAmountBdt: 0,
    serviceChargePerSqftBdt: 20,
    annualEscalationPct: 5,
    minLeaseMonths: 24,
    negotiable: true,
    zoningAuthority: "RAJUK",
    fireNocVerified: true,
    difeCompliant: false,
    leedCertified: null,
    tradeLicenseEligible: true,
    ndaRequiredForDocs: true,
    ...overrides,
  };
}
