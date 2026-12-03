import { db } from "@/db";
import { platformSettings } from "@/db/schema";
import { DomainError } from "@/lib/errors";

export interface PublicSettings {
  featured_boost_price_bdt: number;
  signature_boost_price_bdt: number;
  verification_audit_price_bdt: number;
  escrow_fee_pct: number;
  flex_booking_fee_pct: number;
  usd_exchange_rate: number;
  lead_credit_price_bdt: number;
  due_diligence_price_bdt: number;
  brokerage_lease_months: number;
  brokerage_sale_fee_pct: number;
  managed_flex_share_pct: number;
  partner_referral_fee_pct: number;
}

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  featured_boost_price_bdt: 5000,
  signature_boost_price_bdt: 15000,
  verification_audit_price_bdt: 12500,
  escrow_fee_pct: 1.5,
  flex_booking_fee_pct: 8.0,
  usd_exchange_rate: 121.5,
  lead_credit_price_bdt: 500,
  due_diligence_price_bdt: 18500,
  brokerage_lease_months: 1.0,
  brokerage_sale_fee_pct: 1.5,
  managed_flex_share_pct: 18.0,
  partner_referral_fee_pct: 4.0,
};

export type PublicSettingKey = keyof PublicSettings;

export const ALLOWED_SETTING_KEYS = Object.keys(
  DEFAULT_PUBLIC_SETTINGS
) as PublicSettingKey[];

const SETTING_BOUNDS: Record<
  PublicSettingKey,
  { min: number; max: number; allowZero: boolean; label: string }
> = {
  featured_boost_price_bdt: {
    min: 1,
    max: 1_000_000,
    allowZero: false,
    label: "Featured boost price (BDT)",
  },
  signature_boost_price_bdt: {
    min: 1,
    max: 1_000_000,
    allowZero: false,
    label: "Signature boost price (BDT)",
  },
  verification_audit_price_bdt: {
    min: 1,
    max: 1_000_000,
    allowZero: false,
    label: "Verification audit price (BDT)",
  },
  escrow_fee_pct: {
    min: 0,
    max: 50,
    allowZero: true,
    label: "Escrow fee percentage",
  },
  flex_booking_fee_pct: {
    min: 0,
    max: 50,
    allowZero: true,
    label: "Flex booking fee percentage",
  },
  usd_exchange_rate: {
    min: 1,
    max: 1000,
    allowZero: false,
    label: "USD exchange rate",
  },
  lead_credit_price_bdt: {
    min: 50,
    max: 50_000,
    allowZero: false,
    label: "Lead unlock credit base price (BDT)",
  },
  due_diligence_price_bdt: {
    min: 500,
    max: 500_000,
    allowZero: false,
    label: "Buyer legal due diligence price (BDT)",
  },
  brokerage_lease_months: {
    min: 0.25,
    max: 3,
    allowZero: false,
    label: "Lease brokerage commission (months of rent)",
  },
  brokerage_sale_fee_pct: {
    min: 0.25,
    max: 10,
    allowZero: false,
    label: "Commercial sale brokerage commission (%)",
  },
  managed_flex_share_pct: {
    min: 5,
    max: 40,
    allowZero: false,
    label: "Managed flex revenue share (%)",
  },
  partner_referral_fee_pct: {
    min: 0,
    max: 25,
    allowZero: true,
    label: "Fit-out & compliance partner referral fee (%)",
  },
};

export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbExecutor = typeof db | DbTransaction;

export function isAllowedSettingKey(key: string): key is PublicSettingKey {
  return key in DEFAULT_PUBLIC_SETTINGS;
}

export function validateSettingEntry(
  key: string,
  rawValue: string | number
): { key: PublicSettingKey; value: number; serialized: string } {
  if (!isAllowedSettingKey(key)) {
    throw new DomainError(`Unsupported setting key: ${key}`, 400);
  }

  const num =
    typeof rawValue === "number" ? rawValue : Number(String(rawValue).trim());
  const bounds = SETTING_BOUNDS[key];

  if (!Number.isFinite(num)) {
    throw new DomainError(`${bounds.label} must be a valid finite number.`, 400);
  }
  if (bounds.allowZero ? num < bounds.min : num <= 0) {
    throw new DomainError(
      `${bounds.label} must be ${bounds.allowZero ? `at least ${bounds.min}` : "greater than 0"}.`,
      400
    );
  }
  if (num > bounds.max) {
    throw new DomainError(
      `${bounds.label} must not exceed ${bounds.max}.`,
      400
    );
  }

  return {
    key,
    value: num,
    serialized: String(num),
  };
}

export async function getPublicSettings(
  executor: DbExecutor = db
): Promise<PublicSettings> {
  const rows = await executor.select().from(platformSettings);
  const result: PublicSettings = { ...DEFAULT_PUBLIC_SETTINGS };

  for (const row of rows) {
    if (!isAllowedSettingKey(row.key)) continue;
    const parsed = Number(row.value);
    const bounds = SETTING_BOUNDS[row.key];
    if (
      Number.isFinite(parsed) &&
      (bounds.allowZero ? parsed >= bounds.min : parsed > 0) &&
      parsed <= bounds.max
    ) {
      result[row.key] = parsed;
    }
  }

  return result;
}

export const getPlatformSettings = getPublicSettings;

export async function upsertPlatformSettings(
  entries: Record<string, string | number>,
  executor?: DbExecutor
): Promise<PublicSettings> {
  const keys = Object.keys(entries);
  if (keys.length === 0) {
    throw new DomainError("At least one setting entry is required.", 400);
  }

  const validated = keys.map((key) => validateSettingEntry(key, entries[key]));
  const now = new Date().toISOString();

  const applyWrites = async (exec: DbExecutor) => {
    for (const item of validated) {
      await exec
        .insert(platformSettings)
        .values({
          key: item.key,
          value: item.serialized,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: platformSettings.key,
          set: {
            value: item.serialized,
            updatedAt: now,
          },
        });
    }
    return getPublicSettings(exec);
  };

  if (executor) {
    return applyWrites(executor);
  }

  return db.transaction(async (tx) => applyWrites(tx));
}
