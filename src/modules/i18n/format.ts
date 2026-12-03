export type Locale = "en" | "bn";
export type CurrencyMode = "BDT" | "USD";
export type AreaUnit = "SQFT" | "KATHA";

export const USD_RATE = 121.5;
export const SQFT_PER_KATHA = 720;

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBanglaDigits(input: string): string {
  return input.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatMoney(
  amountBdt: number,
  currency: CurrencyMode = "BDT",
  locale: Locale = "en",
  compact = true,
  usdRate: number = USD_RATE
): string {
  if (!Number.isFinite(amountBdt)) return currency === "BDT" ? "৳0" : "$0";

  const effectiveRate = Number.isFinite(usdRate) && usdRate > 0 ? usdRate : USD_RATE;

  if (currency === "USD") {
    const usd = amountBdt / effectiveRate;
    if (compact) {
      if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
      if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}k`;
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: usd < 100 ? 2 : 0,
    }).format(usd);
  }

  let formatted: string;
  if (compact) {
    if (amountBdt >= 10_000_000) {
      const cr = (amountBdt / 10_000_000).toFixed(2).replace(/\.00$/, "");
      formatted = locale === "bn" ? `৳${toBanglaDigits(cr)} কোটি` : `৳${cr} Cr`;
    } else if (amountBdt >= 100_000) {
      const lakh = (amountBdt / 100_000).toFixed(2).replace(/\.00$/, "");
      formatted = locale === "bn" ? `৳${toBanglaDigits(lakh)} লাখ` : `৳${lakh}L`;
    } else {
      const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amountBdt);
      formatted = locale === "bn" ? `৳${toBanglaDigits(num)}` : `৳${num}`;
    }
  } else {
    const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amountBdt);
    formatted = locale === "bn" ? `৳${toBanglaDigits(num)}` : `৳${num}`;
  }

  return formatted;
}

export function formatPriceWithUnit(
  amountBdt: number,
  unit: string,
  currency: CurrencyMode = "BDT",
  locale: Locale = "en",
  usdRate: number = USD_RATE
): string {
  const money = formatMoney(amountBdt, currency, locale, true, usdRate);
  const unitMapEn: Record<string, string> = {
    TOTAL: "",
    PER_SQFT_MO: "/sqft/mo",
    PER_MONTH: "/mo",
    PER_DESK_MO: "/desk/mo",
    PER_DAY: "/day",
  };
  const unitMapBn: Record<string, string> = {
    TOTAL: "",
    PER_SQFT_MO: "/বর্গফুট/মাস",
    PER_MONTH: "/মাস",
    PER_DESK_MO: "/ডেস্ক/মাস",
    PER_DAY: "/দিন",
  };
  const suffix = (locale === "bn" ? unitMapBn : unitMapEn)[unit] ?? "";
  return `${money}${suffix}`;
}

export function formatArea(
  sqft: number,
  unit: AreaUnit = "SQFT",
  locale: Locale = "en"
): string {
  if (unit === "KATHA") {
    const katha = (sqft / SQFT_PER_KATHA).toFixed(2).replace(/\.00$/, "");
    return locale === "bn" ? `${toBanglaDigits(katha)} কাঠা` : `${katha} Katha`;
  }
  const num = new Intl.NumberFormat("en-US").format(Math.round(sqft));
  return locale === "bn" ? `${toBanglaDigits(num)} বর্গফুট` : `${num} sqft`;
}

const STATUS_LABELS: Record<string, string> = {
  UNSUBMITTED: "Not Submitted",
  PENDING: "Pending",
  PENDING_AUDIT: "Pending Audit",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  UNDER_OFFER: "Under Offer",
  LEASED: "Leased",
  SOLD: "Sold",
  ARCHIVED: "Archived",
  INQUIRY: "Inquiry",
  VIEWING_SCHEDULED: "Viewing Scheduled",
  NDA_SIGNED: "NDA Signed",
  LOI_SUBMITTED: "LOI Submitted",
  COUNTERED: "Countered",
  ACCEPTED: "Accepted",
  ESCROW_FUNDED: "Escrow Funded",
  CLOSED_WON: "Closed Won",
  CANCELLED: "Cancelled",
  RELEASED: "Released",
  REFUNDED: "Refunded",
  HELD: "Held",
  NONE: "None",
  ORDERED: "Ordered",
  IN_REVIEW: "In Review",
  DELIVERED: "Delivered",
  NEW: "New",
  QUALIFIED: "Qualified",
  CONTRACTED: "Contracted",
  COMMISSION_PAID: "Commission Paid",
  INVOICED: "Invoiced",
  COLLECTED: "Collected",
  STANDARD: "Standard",
  FEATURED: "Featured",
  SIGNATURE: "Signature",
  GROWTH_BROKER: "Growth Broker",
  DEVELOPER_PRO: "Developer Pro",
  FREE: "Starter",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BKASH: "bKash",
  NAGAD: "Nagad",
  SSLCOMMERZ_CARD: "SSLCommerz Card",
  BANK_RTGS: "Bank RTGS",
};

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  LEAD_CREDIT_PACK: "Lead Credit Pack",
  DUE_DILIGENCE_REPORT: "Legal Due Diligence",
  BROKERAGE_COMMISSION: "Brokerage Commission",
  ESCROW_TOKEN: "Escrow Token",
  LISTING_BOOST: "Listing Boost",
  VERIFICATION_AUDIT: "Compliance Audit",
  SUBSCRIPTION: "Desk Subscription",
  FLEX_BOOKING: "Flex Booking",
};

export function formatStatusLabel(raw?: string | null): string {
  if (!raw) return "";
  return STATUS_LABELS[raw] ?? raw.replace(/_/g, " ");
}

export function formatPaymentMethod(raw?: string | null): string {
  if (!raw) return "";
  return PAYMENT_METHOD_LABELS[raw] ?? raw.replace(/_/g, " ");
}

export function formatPaymentType(raw?: string | null): string {
  if (!raw) return "";
  return PAYMENT_TYPE_LABELS[raw] ?? raw.replace(/_/g, " ");
}

export function getAvatarTextColor(bgHex?: string | null): "#ffffff" | "#111111" {
  if (!bgHex || !bgHex.startsWith("#")) return "#ffffff";
  const clean = bgHex.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.slice(0, 6);
  if (full.length !== 6) return "#ffffff";
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.179 ? "#111111" : "#ffffff";
}

export const DICT = {
  en: {
    brand: "ShareYourSpace",
    nav: {
      explore: "Explore",
      map: "3D Map",
      share: "Flex",
      pricing: "Pricing",
      how: "Verify",
      dashboard: "Dashboard",
      admin: "Admin",
      listSpace: "List Space",
      signIn: "Sign in",
      searchPlaceholder: "Search corridors or MRT...",
    },
    hero: {
      headline: "Commercial spaces across Bangladesh, verified to close.",
      subtext:
        "Discover, share, lease, or acquire RAJUK-verified offices, flagship retail, and LEED warehouses with live 3D mapping and escrow deal rooms.",
      searchPlaceholder: "Gulshan, Banani, Motijheel, Gazipur...",
      searchCta: "Explore spaces",
      secondaryCta: "List your space",
    },
    footer: {
      copyright: "Dhaka, Chattogram, Gazipur & Sylhet.",
    },
    tx: {
      ALL: "All Deals",
      LEASE: "Lease",
      RENT: "Rent",
      BUY: "Buy",
      SHARE: "Share / Flex",
      JV: "JV / Plot",
    },
    cat: {
      ALL: "All Types",
      OFFICE: "Corporate Office",
      RETAIL: "Retail & Showroom",
      WAREHOUSE: "Warehouse & Logistics",
      INDUSTRIAL: "Industrial / RMG",
      COWORKING: "Shared / Flex Floor",
      LAND: "Commercial Land",
    },
    badges: {
      verified: "SYS Verified",
      pending: "Audit Pending",
      signature: "Signature",
      featured: "Featured",
    },
  },
  bn: {
    brand: "শেয়ারইয়োরস্পেস",
    nav: {
      explore: "স্পেস খুঁজুন",
      map: "থ্রিডি ম্যাপ",
      share: "ফ্লেক্স",
      pricing: "প্যাকেজ",
      how: "যাচাইকরণ",
      dashboard: "ড্যাশবোর্ড",
      admin: "অ্যাডমিন",
      listSpace: "স্পেস পোস্ট করুন",
      signIn: "লগইন",
      searchPlaceholder: "করিডোর বা মেট্রো খুঁজুন...",
    },
    hero: {
      headline: "বাংলাদেশের যাচাইকৃত কমার্শিয়াল স্পেস, স্বচ্ছ লেনদেন।",
      subtext:
        "রাজউক অনুমোদিত অফিস, ফ্ল্যাগশিপ শোরুম, লিড ওয়্যারহাউস এবং শেয়ার্ড ফ্লোর খুঁজুন, তুলনা করুন ও এসক্রো ডিল রুমে নিরাপদে চূড়ান্ত করুন।",
      searchPlaceholder: "গুলশান, বনানী, মতিঝিল, গাজীপুর...",
      searchCta: "স্পেস দেখুন",
      secondaryCta: "স্পেস তালিকাভুক্ত করুন",
    },
    footer: {
      copyright: "বাংলাদেশ লিমিটেড · ঢাকা, চট্টগ্রাম, গাজীপুর ও সিলেট।",
    },
    tx: {
      ALL: "সব ধরন",
      LEASE: "লিজ",
      RENT: "ভাড়া",
      BUY: "ক্রয়",
      SHARE: "শেয়ার / ফ্লেক্স",
      JV: "জয়েন্ট ভেঞ্চার",
    },
    cat: {
      ALL: "সব ক্যাটাগরি",
      OFFICE: "কর্পোরেট অফিস",
      RETAIL: "রিটেইল ও শোরুম",
      WAREHOUSE: "ওয়্যারহাউস",
      INDUSTRIAL: "ইন্ডাস্ট্রিয়াল",
      COWORKING: "শেয়ার্ড ফ্লোর",
      LAND: "কমার্শিয়াল প্লট",
    },
    badges: {
      verified: "ভেরিফাইড",
      pending: "অডিট চলমান",
      signature: "সিগনেচার",
      featured: "ফিচার্ড",
    },
  },
} as const;
