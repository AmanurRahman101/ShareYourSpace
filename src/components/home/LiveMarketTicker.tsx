"use client";

import React from "react";
import { SealCheck, Train, Lightning, Buildings } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/modules/i18n/format";

const BENCHMARKS = [
  { label: "Gulshan Ave Grade-A+", metricBdt: 240, suffix: "/sqft", detail: "1,250 KVA · LEED Gold", icon: Buildings },
  { label: "Motijheel MRT-6 Core", metricBdt: 155, suffix: "/sqft", detail: "8.3% Institutional Yield", icon: Train },
  { label: "Banani Rd 11 Flagship", metricBdt: 1520000, suffix: "/mo", detail: "52ft Double-Height Glass", icon: SealCheck },
  { label: "Gazipur Logistics Hub", metricBdt: 35, suffix: "/sqft", detail: "38ft Clear · DIFE & LEED", icon: Lightning },
  { label: "Gulshan Flex Atelier", metricBdt: 16500, suffix: "/desk", detail: "Zero Salami · Instant Book", icon: Buildings },
  { label: "Agrabad Port CBD", metricBdt: 125, suffix: "/sqft", detail: "10 Min to Seaport Gates", icon: SealCheck },
];

export function LiveMarketTicker() {
  const { currency, locale } = useApp();
  const loopItems = [...BENCHMARKS, ...BENCHMARKS];

  return (
    <div className="surface-obsidian overflow-hidden border-y border-white/10 bg-[#0a100d] py-3.5">
      <div className="animate-ticker flex items-center gap-8">
        {loopItems.map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={`${item.label}-${i}`}
              className="flex shrink-0 items-center gap-3 text-xs"
            >
              <Icon size={15} weight="duotone" className="text-[var(--emerald)]" />
              <span className="font-semibold text-white">{item.label}</span>
              <span className="tabular rounded-md bg-[var(--emerald-soft)] px-2 py-0.5 font-bold text-[#34d399]">
                {formatMoney(item.metricBdt, currency, locale, true)}
                {item.suffix}
              </span>
              <span className="text-[#8ea397]">{item.detail}</span>
              <span className="ml-4 h-3.5 w-px bg-white/15" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
