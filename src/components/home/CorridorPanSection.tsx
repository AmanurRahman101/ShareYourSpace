"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MagnifyingGlass, ArrowRight } from "@phosphor-icons/react";
import { COMMERCIAL_CORRIDORS } from "@/modules/catalog/finance";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

const CORRIDOR_GALLERIES: Record<string, [string, string, string]> = {
  "gulshan-banani": [
    "/images/spaces/office-banani-penthouse.jpg",
    "/images/spaces/hero-gulshan-tower.jpg",
    "/images/spaces/coworking-gulshan-flex.jpg",
  ],
  motijheel: [
    "/images/spaces/office-motijheel-hq.jpg",
    "/images/spaces/hero-gulshan-tower.jpg",
    "/images/spaces/tower-agrabad-ctg.jpg",
  ],
  tejgaon: [
    "/images/spaces/office-tejgaon-tech.jpg",
    "/images/spaces/coworking-gulshan-flex.jpg",
    "/images/spaces/office-uttara-suite.jpg",
  ],
  "gazipur-savar": [
    "/images/spaces/warehouse-gazipur-leed.jpg",
    "/images/spaces/warehouse-narayanganj.jpg",
    "/images/spaces/land-purbachal-cbd.jpg",
  ],
  "agrabad-ctg": [
    "/images/spaces/tower-agrabad-ctg.jpg",
    "/images/spaces/retail-banani-flagship.jpg",
    "/images/spaces/office-motijheel-hq.jpg",
  ],
};

export function CorridorPanSection() {
  const router = useRouter();
  const { currency, locale, platformSettings } = useApp();
  const reduce = useReducedMotion();
  const usdRate = platformSettings.usd_exchange_rate;

  const [activeId, setActiveId] = useState(COMMERCIAL_CORRIDORS[0].id);
  const [searchInput, setSearchInput] = useState("gulshan grade-a floorplate");

  const active =
    COMMERCIAL_CORRIDORS.find((c) => c.id === activeId) ?? COMMERCIAL_CORRIDORS[0];
  const frames = CORRIDOR_GALLERIES[active.id] ?? CORRIDOR_GALLERIES["gulshan-banani"];

  function selectCorridor(id: string) {
    const found = COMMERCIAL_CORRIDORS.find((c) => c.id === id);
    setActiveId(id);
    if (found) {
      setSearchInput(`${found.zoneQuery.toLowerCase()} commercial space`);
    }
  }

  function submitCorridorSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q || q.toLowerCase().includes(active.zoneQuery.toLowerCase())) {
      router.push(`/explore?zone=${encodeURIComponent(active.zoneQuery)}`);
      return;
    }
    router.push(`/explore?q=${encodeURIComponent(q)}`);
  }

  return (
    <section className="bg-[var(--bg)] py-14 lg:py-20">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-5xl">
          Every search opens a new corridor.
        </h2>

        {/* Warm Sage-Taupe Gallery Mat Stage */}
        <div className="relative mt-10 rounded-[28px] bg-[#b5b3a2]/85 p-5 sm:p-10 lg:p-12 dark:bg-[var(--bg-card)]">
          {/* 3 Portrait Architectural Frames */}
          <div className="relative grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
            {frames.map((imgSrc, idx) => (
              <div
                key={`${active.id}-${idx}`}
                className={cn(
                  "relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[var(--bg-subtle)] shadow-lg sm:aspect-[3/3.8]",
                  idx > 0 && "hidden sm:block"
                )}
              >
                <AnimatePresence mode="sync">
                  <motion.img
                    key={imgSrc}
                    src={imgSrc}
                    alt={`${active.name} architectural view ${idx + 1}`}
                    initial={reduce ? false : { opacity: 0.45 }}
                    animate={{ opacity: 1 }}
                    exit={reduce ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full w-full object-cover"
                  />
                </AnimatePresence>
                <div className="pointer-events-none absolute inset-0 bg-black/15" />
              </div>
            ))}

            {/* Centered Frosted Search Pill Floating Across the Stage */}
            <form
              onSubmit={submitCorridorSearch}
              className="absolute left-1/2 top-1/2 z-10 flex w-[min(420px,90%)] -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border border-white/35 bg-black/55 p-1.5 pl-4 text-white shadow-[var(--shadow-float)] backdrop-blur-xl"
            >
              <MagnifyingGlass size={16} className="shrink-0 text-white/85" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search Bangladesh commercial corridor"
                className="min-w-0 flex-1 bg-transparent text-sm font-medium text-white placeholder:text-white/70 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Open corridor spaces"
                className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] [@media(hover:hover)]:hover:bg-white/90"
              >
                <ArrowRight size={14} weight="bold" />
              </button>
            </form>
          </div>

          {/* Interactive Corridor Switcher Pills */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            {COMMERCIAL_CORRIDORS.map((c) => {
              const isSelected = c.id === active.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectCorridor(c.id)}
                  className={cn(
                    "pressable rounded-full px-4 py-2 text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-[var(--cta)] text-[var(--cta-fg)] shadow-sm"
                      : "bg-white/85 text-[#111111] [@media(hover:hover)]:hover:bg-white dark:bg-[var(--bg-subtle)] dark:text-[var(--fg)]"
                  )}
                >
                  {locale === "bn" ? c.nameBn.split(" ")[0] : c.name.split(" ")[0]} &bull;{" "}
                  <span className="tabular">
                    {formatMoney(c.avgRentSqftBdt, currency, locale, true, usdRate)}/sqft
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Calm Editorial Caption Below Mat */}
        <div className="mx-auto mt-7 max-w-md text-center">
          <p className="text-sm leading-relaxed text-[var(--fg-muted)]">
            {active.tagline}
          </p>
          <p className="tabular mt-1 text-xs font-medium text-[var(--emerald)]">
            {active.highlightMetric} &bull; Est. {active.avgYieldPct}% annual yield
          </p>
        </div>
      </div>
    </section>
  );
}
