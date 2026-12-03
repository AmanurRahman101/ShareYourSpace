"use client";

import React, { useEffect, useState } from "react";
import { FloppyDisk, WarningCircle } from "@phosphor-icons/react";
import { DEFAULT_PUBLIC_SETTINGS } from "@/components/providers/AppProvider";

interface SettingsTabProps {
  settings: Record<string, string>;
  saving: boolean;
  onSaveSettings: (entries: Record<string, number>) => Promise<void>;
}

const SETTING_FIELDS: Array<{
  key: keyof typeof DEFAULT_PUBLIC_SETTINGS;
  label: string;
  helper: string;
  min: number;
  max: number;
  step: string;
}> = [
  {
    key: "featured_boost_price_bdt",
    label: "Featured Boost Price (BDT)",
    helper: "30-day search priority listing boost price",
    min: 1,
    max: 1000000,
    step: "any",
  },
  {
    key: "signature_boost_price_bdt",
    label: "Signature Boost Price (BDT)",
    helper: "Homepage & 3D corridor map spotlight price",
    min: 1,
    max: 1000000,
    step: "any",
  },
  {
    key: "verification_audit_price_bdt",
    label: "Verification Audit Price (BDT)",
    helper: "On-site RAJUK, Fire NOC & measurement audit fee",
    min: 1,
    max: 1000000,
    step: "any",
  },
  {
    key: "escrow_fee_pct",
    label: "Escrow Fee (%)",
    helper: "Platform settlement fee on escrow token deposits",
    min: 0,
    max: 50,
    step: "any",
  },
  {
    key: "flex_booking_fee_pct",
    label: "Flex Booking Fee (%)",
    helper: "Platform commission on instant shared-space bookings",
    min: 0,
    max: 50,
    step: "any",
  },
  {
    key: "usd_exchange_rate",
    label: "USD Exchange Rate (BDT per USD)",
    helper: "Live currency conversion rate displayed across marketplace",
    min: 1,
    max: 1000,
    step: "any",
  },
  {
    key: "lead_credit_price_bdt",
    label: "Lead Unlock Credit Base Price (BDT)",
    helper: "Base per-credit value; scales bKash Starter/Desk/Agency packs",
    min: 50,
    max: 50000,
    step: "any",
  },
  {
    key: "due_diligence_price_bdt",
    label: "Buyer Legal Due Diligence Fee (BDT)",
    helper: "Independent 48-hr RAJUK, Khatian & Fire NOC buyer dossier fee",
    min: 500,
    max: 500000,
    step: "any",
  },
  {
    key: "brokerage_lease_months",
    label: "Lease Brokerage Commission (Months)",
    helper: "Standard BD corporate lease mandate commission (e.g. 1.0 month rent)",
    min: 0.25,
    max: 3,
    step: "any",
  },
  {
    key: "brokerage_sale_fee_pct",
    label: "Commercial Sale Commission (%)",
    helper: "Brokerage success fee on outright commercial/land sales & JVs",
    min: 0.25,
    max: 10,
    step: "any",
  },
  {
    key: "managed_flex_share_pct",
    label: "Managed Flex Revenue Share (%)",
    helper: "Monthly recurring ShareYourSpace cut on subdivided managed floors",
    min: 5,
    max: 40,
    step: "any",
  },
  {
    key: "partner_referral_fee_pct",
    label: "Partner Referral Commission (%)",
    helper: "Referral fee on vetted fit-out, Fire NOC & moving contracts",
    min: 0,
    max: 25,
    step: "any",
  },
];

function buildDraft(settings: Record<string, string>): Record<string, string> {
  const initial: Record<string, string> = {};
  for (const field of SETTING_FIELDS) {
    initial[field.key] =
      settings[field.key] ?? String(DEFAULT_PUBLIC_SETTINGS[field.key]);
  }
  return initial;
}

export function SettingsTab({
  settings,
  saving,
  onSaveSettings,
}: SettingsTabProps) {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    buildDraft(settings)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(buildDraft(settings));
  }, [settings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const payload: Record<string, number> = {};
    for (const field of SETTING_FIELDS) {
      const parsed = Number(String(draft[field.key] ?? "").trim());
      if (!Number.isFinite(parsed)) {
        setErrorMsg(`${field.label} must be a valid number.`);
        return;
      }
      if (parsed < field.min || parsed > field.max) {
        setErrorMsg(
          `${field.label} must be between ${field.min} and ${field.max}.`
        );
        return;
      }
      payload[field.key] = parsed;
    }

    await onSaveSettings(payload);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h2 className="text-base font-medium text-[var(--fg)]">
            Platform Monetization &amp; Currency Settings
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
            Updates propagate immediately to live checkout fees, pricing tiers, and USD conversion.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-pill-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs disabled:opacity-50"
        >
          <FloppyDisk size={15} weight="bold" />
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
        >
          <WarningCircle size={16} weight="bold" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SETTING_FIELDS.map((field) => (
          <div
            key={field.key}
            className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
          >
            <label
              htmlFor={`admin-setting-${field.key}`}
              className="block text-xs font-medium text-[var(--fg)]"
            >
              {field.label}
            </label>
            <p className="mt-1 text-xs text-[var(--fg-muted)]">
              {field.helper}
            </p>
            <input
              id={`admin-setting-${field.key}`}
              type="number"
              step={field.step}
              min={field.min}
              max={field.max}
              value={draft[field.key] ?? ""}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  [field.key]: e.target.value,
                }))
              }
              className="field-input tabular mt-2.5 !rounded-xl py-2 text-sm"
            />
          </div>
        ))}
      </div>
    </form>
  );
}
