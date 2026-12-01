"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck, Sparkle, Vault, Buildings } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/modules/i18n/format";

export default function PricingPage() {
  const router = useRouter();
  const { user, currency, locale, openCheckout, platformSettings } = useApp();
  const usdRate = platformSettings.usd_exchange_rate;

  function triggerSubscription(
    tier: "GROWTH_BROKER" | "DEVELOPER_PRO",
    amountBdt: number,
    title: string
  ) {
    openCheckout({
      title: `Activate ${title}`,
      description: `Monthly subscription via bKash, Nagad, SSLCommerz or Bank RTGS.`,
      amountBdt,
      paymentType: "SUBSCRIPTION",
      metadata: { subscriptionTier: tier },
      onDone: () => router.push("/dashboard"),
    });
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-16 lg:py-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-normal tracking-[-0.038em] text-[var(--fg)] sm:text-5xl">
            Free to list. Pay for verified trust, velocity, and closing scale.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
            Designed specifically for Bangladesh&apos;s commercial ecosystem: remove upfront friction for landlords while monetizing physical audits, corridor boosts, escrow protection, and broker CRM scale.
          </p>
        </div>

        {/* Subscription Tiers */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Starter Free */}
          <div className="flex flex-col rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-7">
            <h2 className="text-xl font-medium text-[var(--fg)]">Owner Starter</h2>
            <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
              For individual commercial landlords and shared-floor hosts.
            </p>
            <div className="tabular mt-6 text-4xl font-semibold text-[var(--fg)]">
              {formatMoney(0, currency, locale, true)}
              <span className="font-[family-name:var(--font-sans)] text-sm font-normal text-[var(--fg-muted)]">
                {" "}
                / month
              </span>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-[var(--fg-muted)]">
              {[
                "Up to 3 active commercial or shared listings",
                "Interactive 3D map pin placement",
                "Automated True Occupancy & Salami calculator",
                "Unlimited buyer Deal Rooms & Digital LOIs",
                "Optional pay-per-boost via bKash or Nagad",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-[var(--emerald)]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/list"
              className="btn-pill-secondary mt-8 w-full py-3 text-sm"
            >
              Publish Free Listing
            </Link>
          </div>

          {/* Growth Broker (Recommended) */}
          <div className="relative flex flex-col rounded-[28px] border-2 border-[var(--cta)] bg-[var(--bg-elevated)] p-7 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-medium text-[var(--fg)]">Growth Broker Pro</h2>
              <span className="rounded-full bg-[var(--emerald-soft)] px-3 py-1 text-xs font-medium text-[var(--emerald)]">
                Most Popular
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
              For commercial brokerage desks managing offices, retail, and warehouses.
            </p>
            <div className="tabular mt-6 text-4xl font-semibold text-[var(--fg)]">
              {formatMoney(4999, currency, locale, false)}
              <span className="font-[family-name:var(--font-sans)] text-sm font-normal text-[var(--fg-muted)]">
                {" "}
                / month
              </span>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-[var(--fg-muted)]">
              {[
                "Up to 25 active commercial & industrial listings",
                "2 included Featured Corridor Boosts every month",
                "NDA-gated Legal & Khatian Document Vault",
                "Printable Executive Offering Memorandums (OM)",
                "Verified Broker badge + priority inquiry routing",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-[var(--emerald)]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => triggerSubscription("GROWTH_BROKER", 4999, "Growth Broker Pro")}
              className="btn-pill-primary mt-8 w-full py-3 text-sm"
            >
              {user?.subscriptionTier === "GROWTH_BROKER"
                ? "Current Active Plan"
                : "Activate Growth Broker"}
            </button>
          </div>

          {/* Developer Tower Suite */}
          <div className="flex flex-col rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-7">
            <h2 className="text-xl font-medium text-[var(--fg)]">Developer Tower Suite</h2>
            <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
              For real estate developers, REITS, and institutional portfolio owners.
            </p>
            <div className="tabular mt-6 text-4xl font-semibold text-[var(--fg)]">
              {formatMoney(24999, currency, locale, false)}
              <span className="font-[family-name:var(--font-sans)] text-sm font-normal text-[var(--fg-muted)]">
                {" "}
                / month
              </span>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-[var(--fg-muted)]">
              {[
                "Unlimited towers, floor-stacks, and divisible suites",
                "4 Signature Gold 3D Map Spotlight pins monthly",
                "2 complimentary RAJUK & Laser Sqft Verification Audits",
                "Interactive tower floorplate stack inventory sync",
                "Dedicated escrow & corporate bank RTGS settlement desk",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-[var(--champagne)]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => triggerSubscription("DEVELOPER_PRO", 24999, "Developer Tower Suite")}
              className="btn-pill-secondary mt-8 w-full py-3 text-sm"
            >
              {user?.subscriptionTier === "DEVELOPER_PRO"
                ? "Current Active Plan"
                : "Activate Developer Suite"}
            </button>
          </div>
        </div>

        {/* Transactional & Value-Add Monetization Matrix */}
        <div className="mt-16 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-7 sm:p-10">
          <h2 className="text-2xl font-bold text-[var(--fg)]">
            On-Demand Boosts, Physical Audits &amp; Escrow Economics
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
              <Sparkle size={22} weight="duotone" className="text-[var(--champagne)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Corridor Boosts</h3>
              <div className="tabular mt-1 text-lg font-semibold text-[var(--emerald)]">
                {formatMoney(platformSettings.featured_boost_price_bdt, currency, locale, false, usdRate)} / {formatMoney(platformSettings.signature_boost_price_bdt, currency, locale, false, usdRate)}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                30-day Featured or Signature champagne 3D map pin placement with instant bKash/Nagad activation.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
              <ShieldCheck size={22} weight="duotone" className="text-[var(--emerald)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">SYS Verified Audit</h3>
              <div className="tabular mt-1 text-lg font-semibold text-[var(--emerald)]">
                {formatMoney(platformSettings.verification_audit_price_bdt, currency, locale, false, usdRate)} one-time
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                On-site laser floor measurement, RAJUK/CDA zoning check, Fire NOC audit, and HD architectural shoot.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
              <Vault size={22} weight="duotone" className="text-[var(--emerald)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">LOI Token Escrow</h3>
              <div className="tabular mt-1 text-lg font-semibold text-[var(--emerald)]">
                {platformSettings.escrow_fee_pct}% settlement fee
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Refundable exclusivity deposit held during legal title vetting; 0% fee if title fails verification.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
              <Buildings size={22} weight="duotone" className="text-[var(--champagne)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Flex &amp; Shared Spaces</h3>
              <div className="tabular mt-1 text-lg font-semibold text-[var(--emerald)]">
                {platformSettings.flex_booking_fee_pct}% service fee
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Instant booking for shared office wings, pop-up retail shops, and flexible warehouse bays with digital licenses.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
