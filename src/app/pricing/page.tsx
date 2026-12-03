"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Buildings,
  Calculator,
  Check,
  Coins,
  Handshake,
  PaintBrushBroad,
  ShieldCheck,
  Sparkle,
  Vault,
} from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney, formatStatusLabel } from "@/modules/i18n/format";
import {
  computeDealBrokerageEconomics,
  getLeadPackPriceBdt,
  LEAD_CREDIT_PACKS,
  type LeadPackId,
} from "@/modules/monetization/bd-model";
import { cn } from "@/lib/utils";

export default function PricingPage() {
  const router = useRouter();
  const { user, currency, locale, openCheckout, platformSettings } = useApp();
  const usdRate = platformSettings.usd_exchange_rate;

  // Interactive Bangladesh CRE Deal Economics Calculator state
  const [calcMode, setCalcMode] = useState<"LEASE" | "BUY" | "MANAGED_FLEX">("LEASE");
  const [calcSqft, setCalcSqft] = useState(6000);
  const [calcRateBdt, setCalcRateBdt] = useState(195);

  const calcEconomics = useMemo(() => {
    const isSale = calcMode === "BUY";
    const offeredPriceBdt = isSale ? calcSqft * calcRateBdt : calcRateBdt;
    return computeDealBrokerageEconomics({
      transactionType: isSale ? "BUY" : calcMode === "MANAGED_FLEX" ? "SHARE" : "LEASE",
      priceUnit: isSale ? "TOTAL" : "PER_SQFT_MO",
      offeredPriceBdt,
      requestedSqft: calcSqft,
      mandateType: calcMode === "MANAGED_FLEX" ? "MANAGED_FLEX" : "MANAGED_BROKERAGE",
      brokerageLeaseMonths: platformSettings.brokerage_lease_months,
      brokerageSaleFeePct: platformSettings.brokerage_sale_fee_pct,
      managedFlexSharePct: platformSettings.managed_flex_share_pct,
      partnerReferralFeePct: platformSettings.partner_referral_fee_pct,
    });
  }, [calcMode, calcSqft, calcRateBdt, platformSettings]);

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

  function triggerLeadPack(packId: LeadPackId, name: string, credits: number) {
    const amountBdt = getLeadPackPriceBdt(packId, platformSettings.lead_credit_price_bdt);
    openCheckout({
      title: `Buy ${name} (${credits} Credits)`,
      description: `Pay-as-you-go Verified Lead Credits via bKash, Nagad, or SSLCommerz. Never expires.`,
      amountBdt,
      paymentType: "LEAD_CREDIT_PACK",
      metadata: { leadPackId: packId },
      onDone: () => router.push("/explore"),
    });
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-14 lg:py-20">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* Hero */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--emerald-soft)] px-3 py-1 text-xs font-medium text-[var(--emerald)]">
              <Handshake size={14} weight="bold" />
              Bangladesh Commercial Real Estate Monetization Model
            </span>
            <h1 className="mt-4 text-4xl font-normal tracking-[-0.038em] text-[var(--fg)] sm:text-5xl">
              Zero landlord friction. Pay for verified leads, legal certainty, and closed corporate deals.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
              Engineered specifically for Dhaka, Chattogram, Gazipur &amp; Sylhet: instant bKash Lead Credits with zero monthly lock-in, Mushak-6.3 VAT-compliant corporate brokerage mandates, managed flex subdivision for idle floors, and buyer-side RAJUK legal due diligence.
            </p>
          </div>
          {user && (
            <div className="shrink-0 rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-5 py-4">
              <div className="text-xs font-medium uppercase tracking-wide text-[var(--fg-muted)]">
                Your Active Balance
              </div>
              <div className="mt-1 flex items-center gap-3">
                <span className="tabular text-2xl font-semibold text-[var(--emerald)]">
                  {user.leadCredits} Credits
                </span>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg)]">
                  {formatStatusLabel(user.subscriptionTier)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Quick-Jump Section Bar */}
        <nav
          aria-label="Pricing sections"
          className="mt-8 flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-4"
        >
          {[
            { href: "#lead-packs", label: "Lead Credit Packs" },
            { href: "#calculator", label: "Brokerage & Flex Calculator" },
            { href: "#desk-plans", label: "Desk Plans" },
            { href: "#on-demand-matrix", label: "On-Demand & Escrow Matrix" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="pressable rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Section 1: Pay-As-You-Go Verified Lead Credit Packs (bKash / Nagad) */}
        <section id="lead-packs" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-medium tracking-[-0.025em] text-[var(--fg)]">
                <Coins size={24} weight="duotone" className="text-[var(--emerald)]" />
                Pay-As-You-Go Verified Lead Credits (bKash / Nagad)
              </h2>
              <p className="mt-1 text-sm text-[var(--fg-muted)]">
                No monthly SaaS trap. Spend 1 credit only when you want to reveal a verified landlord&apos;s direct line or corporate tenant brief. Base rate:{" "}
                <span className="tabular font-medium text-[var(--fg)]">
                  {formatMoney(platformSettings.lead_credit_price_bdt, currency, locale, false, usdRate)}/credit
                </span>
                .
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {LEAD_CREDIT_PACKS.map((pack, idx) => {
              const packPrice = getLeadPackPriceBdt(
                pack.id,
                platformSettings.lead_credit_price_bdt
              );
              const perLead = Math.round(packPrice / pack.credits);
              const featured = idx === 1;
              return (
                <div
                  key={pack.id}
                  className={cn(
                    "flex flex-col rounded-[24px] border p-6",
                    featured
                      ? "border-[var(--emerald)]/50 bg-[var(--bg-elevated)] shadow-[var(--shadow-card)]"
                      : "border-[var(--border)] bg-[var(--bg-card)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--emerald)]">
                      {pack.badge}
                    </span>
                    <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--emerald)]">
                      {pack.discountLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 text-xl font-medium text-[var(--fg)]">
                    {pack.name}
                  </h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="tabular text-3xl font-semibold text-[var(--fg)]">
                      {formatMoney(packPrice, currency, locale, false, usdRate)}
                    </span>
                    <span className="tabular text-xs text-[var(--fg-muted)]">
                      for {pack.credits} credits ({formatMoney(perLead, currency, locale, false, usdRate)}/lead)
                    </span>
                  </div>
                  <p className="mt-3 flex-1 text-xs leading-relaxed text-[var(--fg-muted)]">
                    {pack.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => triggerLeadPack(pack.id, pack.name, pack.credits)}
                    className={cn(
                      "mt-6 w-full py-2.5 text-sm",
                      featured ? "btn-pill-primary" : "btn-pill-secondary"
                    )}
                  >
                    Buy {pack.credits} Credits via bKash / Nagad
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Interactive Bangladesh Deal & Revenue Calculator */}
        <section id="calculator" className="mt-14 rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-medium tracking-[-0.025em] text-[var(--fg)]">
                <Calculator size={24} weight="duotone" className="text-[var(--emerald)]" />
                Bangladesh Corporate Brokerage &amp; Managed Flex Calculator
              </h2>
              <p className="mt-1 text-sm text-[var(--fg-muted)]">
                Model real Dhaka commercial economics: ৳0-upfront success mandates with Mushak-6.3 VAT invoicing vs. recurring Managed Flex revenue share on idle full floors.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "LEASE" as const, label: "Corporate Lease" },
                { id: "BUY" as const, label: "Commercial Sale" },
                { id: "MANAGED_FLEX" as const, label: "Managed Flex Floor" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={calcMode === m.id}
                  onClick={() => {
                    setCalcMode(m.id);
                    if (m.id === "BUY") setCalcRateBdt(18500);
                    else if (m.id === "MANAGED_FLEX") setCalcRateBdt(245);
                    else setCalcRateBdt(195);
                  }}
                  className={cn(
                    "pressable rounded-full px-3.5 py-1.5 text-xs font-medium",
                    calcMode === m.id
                      ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                      : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-[var(--fg)]">
                  <label htmlFor="calc-sqft">Floorplate Area (Sqft)</label>
                  <span className="tabular font-semibold text-[var(--emerald)]">
                    {calcSqft.toLocaleString()} sqft
                  </span>
                </div>
                <input
                  id="calc-sqft"
                  type="range"
                  min={1000}
                  max={25000}
                  step={500}
                  value={calcSqft}
                  onChange={(e) => setCalcSqft(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--emerald)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-[var(--fg)]">
                  <label htmlFor="calc-rate">
                    {calcMode === "BUY" ? "Sale Rate (BDT / sqft)" : "Monthly Rate (BDT / sqft)"}
                  </label>
                  <span className="tabular font-semibold text-[var(--fg)]">
                    ৳{calcRateBdt.toLocaleString()}/sqft
                  </span>
                </div>
                <input
                  id="calc-rate"
                  type="range"
                  min={calcMode === "BUY" ? 8000 : 80}
                  max={calcMode === "BUY" ? 35000 : 400}
                  step={calcMode === "BUY" ? 500 : 5}
                  value={calcRateBdt}
                  onChange={(e) => setCalcRateBdt(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--emerald)]"
                />
              </div>

              <div className="rounded-2xl bg-[var(--bg-elevated)] p-4 text-xs text-[var(--fg-muted)]">
                <div className="font-semibold text-[var(--fg)]">{calcEconomics.feeBasisLabel}</div>
                <p className="mt-1 leading-relaxed">
                  {calcMode === "MANAGED_FLEX"
                    ? "Instead of sitting vacant for 12+ months waiting for a single anchor tenant, ShareYourSpace subdivides the floor into turnkey 1,200–2,500 sqft suites and remits 82% of collected monthly rent straight to the landlord."
                    : "৳0 upfront listing fee. Complimentary RAJUK & Fire field audit included on 90-day corporate mandates; formal Mushak-6.3 VAT invoice issued at handover."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                <div className="text-xs text-[var(--fg-muted)]">
                  {calcMode === "BUY" ? "Total Commercial Sale Value" : "Gross Monthly Floor Rent"}
                </div>
                <div className="tabular mt-1.5 text-2xl font-semibold text-[var(--fg)]">
                  {formatMoney(calcEconomics.grossDealBaseBdt, currency, locale, true, usdRate)}
                </div>
                <div className="mt-1 text-xs text-[var(--fg-subtle)]">
                  {calcMode === "MANAGED_FLEX"
                    ? `Landlord net (82%): ${formatMoney(
                        Math.round(
                          calcEconomics.grossDealBaseBdt - calcEconomics.brokerageFeeBdt
                        ),
                        currency,
                        locale,
                        true,
                        usdRate
                      )}/mo`
                    : "Verified corporate deal value"}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--emerald-soft)] p-4">
                <div className="text-xs font-medium text-[var(--emerald)]">
                  {calcEconomics.isRecurringMonthly
                    ? `Monthly ShareYourSpace Fee (${platformSettings.managed_flex_share_pct}%)`
                    : "Net Success Commission (Excl. VAT)"}
                </div>
                <div className="tabular mt-1.5 text-2xl font-semibold text-[var(--emerald)]">
                  {formatMoney(calcEconomics.brokerageFeeBdt, currency, locale, false, usdRate)}
                  {calcEconomics.isRecurringMonthly ? "/mo" : ""}
                </div>
                <div className="tabular mt-1 text-xs text-[var(--fg-muted)]">
                  + 15% Mushak-6.3 VAT: {formatMoney(calcEconomics.vatAmountBdt, currency, locale, false, usdRate)}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                <div className="text-xs text-[var(--fg-muted)]">
                  Total Corporate Invoice (Incl. VAT)
                </div>
                <div className="tabular mt-1.5 text-xl font-semibold text-[var(--fg)]">
                  {formatMoney(calcEconomics.totalPayableWithVatBdt, currency, locale, false, usdRate)}
                </div>
                <div className="mt-1 text-xs text-[var(--fg-subtle)]">
                  Payable only upon signed handover / RTGS
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                  <PaintBrushBroad size={14} className="text-[var(--champagne)]" />
                  Est. Fit-Out Partner Ecosystem ({platformSettings.partner_referral_fee_pct}%)
                </div>
                <div className="tabular mt-1.5 text-xl font-semibold text-[var(--champagne)]">
                  {formatMoney(calcEconomics.estimatedPartnerReferralBdt, currency, locale, false, usdRate)}
                </div>
                <div className="tabular mt-1 text-xs text-[var(--fg-subtle)]">
                  On ~{formatMoney(calcEconomics.estimatedFitoutBudgetBdt, currency, locale, true, usdRate)} turnkey interior budget
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Subscription Tiers (Enforced Quotas + Included Lead Credits) */}
        <section id="desk-plans" className="mt-14">
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-[var(--fg)]">
            Brokerage Desk &amp; Institutional Portfolio Plans
          </h2>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Active listing quotas are enforced on-platform. Upgrading immediately adds monthly Verified Lead Credits to your balance.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Starter Free */}
            <div className="flex flex-col rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-7">
              <h3 className="text-xl font-medium text-[var(--fg)]">Owner Starter</h3>
              <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
                For individual commercial landlords and shared-floor hosts.
              </p>
              <div className="tabular mt-6 text-4xl font-semibold text-[var(--fg)]">
                {formatMoney(0, currency, locale, true, usdRate)}
                <span className="font-[family-name:var(--font-sans)] text-sm font-normal text-[var(--fg-muted)]">
                  {" "}
                  / month
                </span>
              </div>
              <ul className="mt-6 flex-1 space-y-3 text-sm text-[var(--fg-muted)]">
                {[
                  "Up to 3 active commercial or shared listings (enforced)",
                  "Eligible for ৳0-upfront Managed Corporate Mandate",
                  "Interactive 3D map pin & True Occupancy calculator",
                  "Unlimited buyer Deal Rooms & Digital LOIs",
                  "Pay-as-you-go Lead Credits & bKash boosts",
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
                <h3 className="text-xl font-medium text-[var(--fg)]">Growth Broker Pro</h3>
                <span className="rounded-full bg-[var(--emerald-soft)] px-3 py-1 text-xs font-medium text-[var(--emerald)]">
                  Most Popular
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
                For commercial brokerage desks managing offices, retail, and warehouses.
              </p>
              <div className="tabular mt-6 text-4xl font-semibold text-[var(--fg)]">
                {formatMoney(4999, currency, locale, false, usdRate)}
                <span className="font-[family-name:var(--font-sans)] text-sm font-normal text-[var(--fg-muted)]">
                  {" "}
                  / month
                </span>
              </div>
              <ul className="mt-6 flex-1 space-y-3 text-sm text-[var(--fg-muted)]">
                {[
                  "Up to 25 active commercial & industrial listings",
                  "15 Verified Lead Credits credited immediately on activation",
                  "NDA-gated Legal & Khatian Document Vault",
                  "Mushak-6.3 VAT co-broking settlement desk",
                  "Verified Broker badge + printable Offering Memorandums",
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
              <h3 className="text-xl font-medium text-[var(--fg)]">Developer Tower Suite</h3>
              <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
                For real estate developers, REITs, and institutional portfolio owners.
              </p>
              <div className="tabular mt-6 text-4xl font-semibold text-[var(--fg)]">
                {formatMoney(24999, currency, locale, false, usdRate)}
                <span className="font-[family-name:var(--font-sans)] text-sm font-normal text-[var(--fg-muted)]">
                  {" "}
                  / month
                </span>
              </div>
              <ul className="mt-6 flex-1 space-y-3 text-sm text-[var(--fg-muted)]">
                {[
                  "Unlimited towers, floor-stacks, and divisible suites",
                  "50 Verified Lead Credits credited immediately on activation",
                  "Priority Managed Flex subdivision for vacant full floors",
                  "Interactive tower floorplate stack inventory sync",
                  "Dedicated corporate RTGS & Mushak-6.3 closing desk",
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
        </section>

        {/* Section 4: Transactional & Value-Add Monetization Matrix (flattened card hierarchy) */}
        <section id="on-demand-matrix" className="mt-14">
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-[var(--fg)]">
            On-Demand Boosts, Buyer Legal Due Diligence &amp; Settlement Economics
          </h2>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Transparent transactional pricing synchronized directly with platform operations.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
              <Sparkle size={22} weight="duotone" className="text-[var(--champagne)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Corridor Boosts</h3>
              <div className="tabular mt-1 text-base font-semibold text-[var(--emerald)]">
                {formatMoney(platformSettings.featured_boost_price_bdt, currency, locale, false, usdRate)} / {formatMoney(platformSettings.signature_boost_price_bdt, currency, locale, false, usdRate)}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                30-day Featured or Signature champagne 3D map pin placement via bKash/Nagad.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
              <ShieldCheck size={22} weight="duotone" className="text-[var(--emerald)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Buyer Due Diligence</h3>
              <div className="tabular mt-1 text-base font-semibold text-[var(--emerald)]">
                {formatMoney(platformSettings.due_diligence_price_bdt, currency, locale, false, usdRate)} dossier
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Buyer-paid 48-hr RAJUK, CS/RS/BS Khatian, Fire NOC &amp; laser carpet sqft legal dossier.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
              <ShieldCheck size={22} weight="duotone" className="text-[var(--champagne)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Landlord Audit</h3>
              <div className="tabular mt-1 text-base font-semibold text-[var(--emerald)]">
                {formatMoney(platformSettings.verification_audit_price_bdt, currency, locale, false, usdRate)} one-time
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Optional upfront Verified Shield (or ৳0 upfront under Managed Corporate Mandate).
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
              <Vault size={22} weight="duotone" className="text-[var(--emerald)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Bank Escrow Rail</h3>
              <div className="tabular mt-1 text-base font-semibold text-[var(--emerald)]">
                {platformSettings.escrow_fee_pct}% settlement fee
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Refundable exclusivity holding token structured for bank-partnered settlement rails.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 sm:col-span-2 lg:col-span-2">
              <Buildings size={22} weight="duotone" className="text-[var(--champagne)]" />
              <h3 className="mt-3 text-base font-medium text-[var(--fg)]">Flex &amp; Shared Ops</h3>
              <div className="tabular mt-1 text-base font-semibold text-[var(--emerald)]">
                {platformSettings.flex_booking_fee_pct}% booking fee / {platformSettings.managed_flex_share_pct}% managed floorplate share
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Instant turnkey desk booking commission ({platformSettings.flex_booking_fee_pct}%) or full-floor subdivision &amp; billing management ({platformSettings.managed_flex_share_pct}% recurring share).
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
