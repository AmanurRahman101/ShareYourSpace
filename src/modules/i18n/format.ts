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

export const DICT = {
  en: {
    brand: "ShareYourSpace",
    nav: {
      explore: "Explore",
      map: "3D Map",
      share: "Flex & Share",
      pricing: "Pricing",
      how: "Verification",
      dashboard: "Dashboard",
      admin: "Admin",
      listSpace: "List Space",
      signIn: "Sign in",
    },
    hero: {
      headline: "Commercial spaces across Bangladesh, verified to close.",
      subtext:
        "Discover, share, lease, or acquire RAJUK-verified offices, flagship retail, and LEED warehouses with live 3D mapping and escrow deal rooms.",
      searchPlaceholder: "Gulshan, Banani, Motijheel, Gazipur...",
      searchCta: "Search Spaces",
      secondaryCta: "Open 3D Map",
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
      share: "শেয়ার্ড ও ফ্লেক্স",
      pricing: "প্যাকেজ",
      how: "ভেরিফিকেশন",
      dashboard: "ড্যাশবোর্ড",
      admin: "অ্যাডমিন",
      listSpace: "স্পেস পোস্ট করুন",
      signIn: "লগইন",
    },
    hero: {
      headline: "বাংলাদেশের যাচাইকৃত কমার্শিয়াল স্পেস, স্বচ্ছ লেনদেন।",
      subtext:
        "রাজউক অনুমোদিত অফিস, ফ্ল্যাগশিপ শোরুম, লিড ওয়্যারহাউস এবং শেয়ার্ড ফ্লোর খুঁজুন, তুলনা করুন ও এসক্রো ডিল রুমে নিরাপদে চূড়ান্ত করুন।",
      searchPlaceholder: "গুলশান, বনানী, মতিঝিল, গাজীপুর...",
      searchCta: "স্পেস খুঁজুন",
      secondaryCta: "থ্রিডি ম্যাপ দেখুন",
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
