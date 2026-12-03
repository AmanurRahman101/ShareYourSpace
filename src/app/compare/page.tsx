"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Scales, Trash, ArrowRight, SealCheck } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { computeTrueOccupancyCost } from "@/modules/catalog/finance";
import { formatArea, formatMoney, formatPriceWithUnit } from "@/modules/i18n/format";
import type { SpaceCardItem } from "@/components/spaces/SpaceCard";

interface FullCompareItem extends SpaceCardItem {
  advanceMonths: number;
  serviceChargePerSqftBdt: number;
  annualEscalationPct: number;
  approachRoadWidthFt: number;
  ceilingHeightFt: number;
  buildingGrade: string;
}

export default function ComparePage() {
  const { compareIds, toggleCompare, clearCompare, currency, locale, areaUnit, platformSettings } =
    useApp();
  const usdRate = platformSettings.usd_exchange_rate;
  const [items, setItems] = useState<FullCompareItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    fetch("/api/spaces")
      .then((r) => {
        if (!r.ok) throw new Error("Unable to load comparison matrix.");
        return r.json();
      })
      .then((d) => {
        const all: FullCompareItem[] = d.spaces || [];
        const picked =
          compareIds.length > 0
            ? all.filter((s) => compareIds.includes(s.id))
            : all.slice(0, 3);
        setItems(picked);
      })
      .catch(() => {
        setErrorMsg("Unable to load comparison matrix right now.");
      })
      .finally(() => setLoading(false));
  }, [compareIds]);

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-4xl">
              <Scales size={28} className="text-[var(--emerald)]" />
              Commercial Underwriting Comparator
            </h1>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">
              {compareIds.length > 0
                ? `Comparing your ${items.length} selected commercial spaces side by side.`
                : "Showing 3 featured Dhaka benchmark spaces. Click the balance icon on any listing card to customize."}
            </p>
          </div>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="btn-pill-secondary px-4 py-2 text-xs text-[var(--fg-muted)] hover:text-[var(--danger)]"
            >
              <Trash size={14} />
              Clear Selection
            </button>
          )}
        </div>

        {loading ? (
          <div className="mt-8 h-96 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
        ) : errorMsg ? (
          <div
            role="alert"
            className="mt-8 rounded-[24px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-8 text-center text-sm font-medium text-[var(--danger)]"
          >
            {errorMsg}
          </div>
        ) : (
          <div className="mt-8 overflow-x-auto rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="w-52 p-5 text-xs font-medium text-[var(--fg-muted)]">
                    Metric
                  </th>
                  {items.map((sp) => (
                    <th key={sp.id} className="p-5 align-top">
                      <img
                        src={sp.heroImage}
                        alt={sp.title}
                        className="aspect-[16/9] w-full rounded-2xl object-cover"
                      />
                      <div className="mt-3 flex items-center gap-1 text-xs font-medium text-[var(--emerald)]">
                        <span>{sp.zone}</span>
                        {sp.verificationStatus === "VERIFIED" && <SealCheck size={14} weight="fill" />}
                      </div>
                      <Link
                        href={`/spaces/${sp.slug}`}
                        className="mt-1 line-clamp-2 block text-base font-medium text-[var(--fg)] hover:text-[var(--emerald)]"
                      >
                        {sp.title.replace(/\s*—\s*/g, ", ")}
                      </Link>
                      {compareIds.includes(sp.id) && (
                        <button
                          type="button"
                          onClick={() => toggleCompare(sp.id)}
                          className="pressable mt-2 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--danger)]"
                        >
                          Remove
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Headline Price</td>
                  {items.map((sp) => (
                    <td key={sp.id} className="tabular p-4 font-bold text-[var(--fg)]">
                      {formatPriceWithUnit(sp.priceAmountBdt, sp.priceUnit, currency, locale, usdRate)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Available Area</td>
                  {items.map((sp) => (
                    <td key={sp.id} className="tabular p-4 text-[var(--fg)]">
                      {formatArea(sp.availableAreaSqft, areaUnit, locale)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Day-1 Cash Outlay</td>
                  {items.map((sp) => {
                    const c = computeTrueOccupancyCost({
                      transactionType: sp.transactionType,
                      priceAmountBdt: sp.priceAmountBdt,
                      priceUnit: sp.priceUnit,
                      areaSqft: sp.availableAreaSqft,
                      advanceMonths: sp.advanceMonths,
                      salamiAmountBdt: sp.salamiAmountBdt,
                      serviceChargePerSqftBdt: sp.serviceChargePerSqftBdt,
                      annualEscalationPct: sp.annualEscalationPct,
                      estimatedCapRatePct: sp.estimatedCapRatePct,
                    });
                    return (
                      <td key={sp.id} className="tabular p-4 font-semibold text-[var(--champagne)]">
                        {formatMoney(c.totalUpfrontCashBdt, currency, locale, true, usdRate)}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Power &amp; Parking</td>
                  {items.map((sp) => (
                    <td key={sp.id} className="tabular p-4 text-[var(--fg)]">
                      {sp.powerLoadKva} KVA &bull; {sp.parkingSlots} bays
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Road &amp; Clearance</td>
                  {items.map((sp) => (
                    <td key={sp.id} className="tabular p-4 text-[var(--fg)]">
                      {sp.approachRoadWidthFt}ft road &bull; {sp.ceilingHeightFt}ft ceiling
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Zoning &amp; Fire NOC</td>
                  {items.map((sp) => (
                    <td key={sp.id} className="p-4 text-[var(--fg)]">
                      {sp.zoningAuthority} &bull; {sp.fireNocVerified ? "Fire NOC Verified" : "Pending"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[var(--fg-muted)]">Est. Yield (Cap Rate)</td>
                  {items.map((sp) => (
                    <td key={sp.id} className="tabular p-4 font-bold text-[var(--emerald)]">
                      {sp.estimatedCapRatePct}% p.a.
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4" />
                  {items.map((sp) => (
                    <td key={sp.id} className="p-4">
                      <Link
                        href={`/spaces/${sp.slug}`}
                        className="btn-pill-primary px-4 py-2 text-xs"
                      >
                        Inspect Space
                        <ArrowRight size={14} weight="bold" />
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
