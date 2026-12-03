"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, SealCheck } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { AnimatedValue } from "@/components/motion/AnimatedValue";
import { computeTrueOccupancyCost } from "@/modules/catalog/finance";
import { formatArea, formatMoney } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

const INTERACTIVE_SUITES = [
  {
    id: "flex-7a",
    shortLabel: "Suite 7A",
    slug: "gulshan-1-shared-executive-floor-flex-suites",
    building: "The Meridian Atelier, Gulshan 1",
    image: "/images/spaces/coworking-gulshan-flex.jpg",
    mode: "SHARE",
    sqft: 950,
    desks: 12,
    priceAmountBdt: 16500,
    priceUnit: "PER_DESK_MO",
    advanceMonths: 2,
    salamiAmountBdt: 0,
    serviceChargePerSqftBdt: 0,
    annualEscalationPct: 0,
  },
  {
    id: "flex-7b",
    shortLabel: "Suite 7B",
    slug: "gulshan-1-shared-executive-floor-flex-suites",
    building: "The Meridian Atelier, Gulshan 1",
    image: "/images/spaces/office-tejgaon-tech.jpg",
    mode: "SHARE",
    sqft: 1750,
    desks: 24,
    priceAmountBdt: 16000,
    priceUnit: "PER_DESK_MO",
    advanceMonths: 2,
    salamiAmountBdt: 0,
    serviceChargePerSqftBdt: 0,
    annualEscalationPct: 0,
  },
  {
    id: "corp-14n",
    shortLabel: "Level 14N",
    slug: "gulshan-avenue-glass-crest-tower-floor-14",
    building: "Glass Crest Tower, Gulshan Ave",
    image: "/images/spaces/hero-gulshan-tower.jpg",
    mode: "LEASE",
    sqft: 6200,
    desks: 65,
    priceAmountBdt: 240,
    priceUnit: "PER_SQFT_MO",
    advanceMonths: 6,
    salamiAmountBdt: 0,
    serviceChargePerSqftBdt: 32,
    annualEscalationPct: 5,
  },
  {
    id: "retail-11",
    shortLabel: "Banani Rd 11",
    slug: "banani-road-11-double-height-flagship-showroom",
    building: "Banani Road 11 Flagship Corner",
    image: "/images/spaces/retail-banani-flagship.jpg",
    mode: "LEASE",
    sqft: 4200,
    desks: 0,
    priceAmountBdt: 1520000,
    priceUnit: "PER_MONTH",
    advanceMonths: 12,
    salamiAmountBdt: 2500000,
    serviceChargePerSqftBdt: 15,
    annualEscalationPct: 7.5,
  },
];

export function FloorSplitterShowcase() {
  const { currency, locale, areaUnit, platformSettings } = useApp();
  const reduce = useReducedMotion();
  const [selectedId, setSelectedId] = useState(INTERACTIVE_SUITES[0].id);
  const usdRate = platformSettings.usd_exchange_rate;

  const active =
    INTERACTIVE_SUITES.find((s) => s.id === selectedId) ?? INTERACTIVE_SUITES[0];

  const calc = useMemo(
    () =>
      computeTrueOccupancyCost({
        transactionType: active.mode,
        priceAmountBdt: active.priceAmountBdt,
        priceUnit: active.priceUnit,
        areaSqft: active.sqft,
        advanceMonths: active.advanceMonths,
        salamiAmountBdt: active.salamiAmountBdt,
        serviceChargePerSqftBdt: active.serviceChargePerSqftBdt,
        annualEscalationPct: active.annualEscalationPct,
        estimatedCapRatePct: 8.2,
        desksCount: active.desks || undefined,
      }),
    [active]
  );

  const fmtExact = useCallback(
    (n: number) => formatMoney(n, currency, locale, false, usdRate),
    [currency, locale, usdRate]
  );
  const fmtCompact = useCallback(
    (n: number) => formatMoney(n, currency, locale, true, usdRate),
    [currency, locale, usdRate]
  );

  return (
    <section className="bg-[var(--bg)] py-14 lg:py-22">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Editorial Headline + Suite Selector Pills */}
          <div className="lg:col-span-4 lg:text-right">
            <h2 className="text-3xl font-normal leading-[1.08] tracking-[-0.038em] text-[var(--fg)] sm:text-5xl">
              Know what you&apos;re signing into.
            </h2>

            <div className="mt-6 flex flex-wrap gap-2 lg:justify-end">
              {INTERACTIVE_SUITES.map((item) => {
                const isSelected = item.id === active.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "pressable rounded-full px-3.5 py-1.5 text-xs font-medium",
                      isSelected
                        ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                        : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    )}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Column: Portrait Photo + Floating Frosted Financial Hotspots */}
          <div className="lg:col-span-4">
            <div className="relative mx-auto aspect-[3/4.1] max-w-[360px] overflow-hidden rounded-[24px] bg-[var(--bg-card)] shadow-[var(--shadow-float)]">
              <AnimatePresence mode="sync">
                <motion.img
                  key={active.image}
                  src={active.image}
                  alt={active.building}
                  initial={reduce ? false : { opacity: 0.45 }}
                  animate={{ opacity: 1 }}
                  exit={reduce ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-full object-cover"
                />
              </AnimatePresence>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-black/15" />

              {/* Top Hotspot: Area & Format */}
              <div className="absolute left-4 top-4 rounded-full bg-white/94 px-3.5 py-1.5 text-xs font-medium text-[#111111] shadow-md backdrop-blur-md">
                {active.building.split(",")[0]} &bull;{" "}
                <span className="tabular font-semibold">
                  {formatArea(active.sqft, areaUnit, locale)}
                </span>
              </div>

              {/* Center Interactive Hotspot Pills */}
              <div className="absolute inset-x-4 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2.5">
                <Link
                  href={`/spaces/${active.slug}`}
                  className="pressable flex items-center gap-2 rounded-full border border-white/30 bg-black/55 px-4 py-2 text-xs text-white shadow-xl backdrop-blur-xl hover:bg-black/75"
                >
                  <span>Monthly:</span>
                  <AnimatedValue
                    value={calc.monthlyTotalOutflowBdt}
                    formatter={fmtExact}
                    className="tabular font-semibold text-white"
                  />
                  <ArrowUpRight size={13} weight="bold" />
                </Link>

                <Link
                  href={`/spaces/${active.slug}`}
                  className="pressable flex items-center gap-2 rounded-full border border-white/30 bg-black/55 px-4 py-2 text-xs text-white shadow-xl backdrop-blur-xl hover:bg-black/75"
                >
                  <span>Day-1 Cash:</span>
                  <AnimatedValue
                    value={calc.totalUpfrontCashBdt}
                    formatter={fmtCompact}
                    className="tabular font-semibold text-[#f3d9a4]"
                  />
                  <span className="opacity-75">
                    ({active.advanceMonths}m Adv{active.salamiAmountBdt > 0 ? " + Salami" : ""})
                  </span>
                </Link>
              </div>

              {/* Bottom Hotspot: 3-Year Total & Compliance */}
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 rounded-2xl bg-white/92 px-3.5 py-2.5 text-xs text-[#111111] shadow-lg backdrop-blur-md">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#13795b]">
                  <SealCheck size={14} weight="fill" />
                  RAJUK &amp; Fire NOC
                </span>
                <span className="tabular font-semibold">
                  3yr:{" "}
                  <AnimatedValue value={calc.threeYearTotalCommitmentBdt} formatter={fmtCompact} />
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Calm Editorial Explainer */}
          <div className="lg:col-span-4">
            <p className="max-w-[36ch] text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
              ShareYourSpace reveals exact Advance deposits, Salami goodwill, monthly Service Charges, and annual escalations before you ever step into a negotiation. Unlock RAJUK occupancy deeds behind a 1-click NDA.
            </p>
            <div className="mt-5">
              <Link
                href={`/spaces/${active.slug}`}
                className="btn-pill-secondary px-5 py-2.5 text-xs font-semibold"
              >
                Inspect full space <ArrowUpRight size={14} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
