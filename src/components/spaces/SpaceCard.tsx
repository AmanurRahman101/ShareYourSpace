"use client";

import React from "react";
import Link from "next/link";
import {
  BookmarkSimple,
  Scales,
  SealCheck,
  Sparkle,
  Train,
} from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { DICT, formatArea, formatPriceWithUnit } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

export interface SpaceCardItem {
  id: string;
  slug: string;
  title: string;
  titleBn: string;
  summary: string;
  transactionType: string;
  category: string;
  city: string;
  zone: string;
  totalAreaSqft: number;
  availableAreaSqft: number;
  powerLoadKva: number;
  parkingSlots: number;
  nearestMrtStation: string | null;
  mrtDistanceMeters: number | null;
  priceAmountBdt: number;
  priceUnit: string;
  salamiAmountBdt: number;
  estimatedCapRatePct: number;
  zoningAuthority: string;
  fireNocVerified: boolean;
  leedCertified: string | null;
  verificationStatus: string;
  boostTier: string;
  status: string;
  heroImage: string;
  lat: number;
  lng: number;
}

export function SpaceCard({
  space,
  highlighted = false,
  onHover,
}: {
  space: SpaceCardItem;
  highlighted?: boolean;
  onHover?: (id: string | null) => void;
}) {
  const { locale, currency, areaUnit, savedIds, toggleSave, compareIds, toggleCompare } =
    useApp();
  const isSaved = savedIds.includes(space.id);
  const isCompared = compareIds.includes(space.id);
  const txLabel =
    DICT[locale].tx[space.transactionType as keyof typeof DICT.en.tx] ?? space.transactionType;
  const displayTitle = locale === "bn" ? space.titleBn : space.title;
  const cleanTitle = displayTitle.replace(/\s*—\s*/g, ", ");

  return (
    <article
      onMouseEnter={() => onHover?.(space.id)}
      onMouseLeave={() => onHover?.(null)}
      className="group flex flex-col"
    >
      {/* Gallery Rounded Photographic Frame */}
      <div
        className={cn(
          "relative aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-[var(--bg-subtle)] transition-[box-shadow,transform] duration-300 ease-out",
          highlighted
            ? "ring-2 ring-[var(--fg)] ring-offset-2 ring-offset-[var(--bg)] shadow-[var(--shadow-card)]"
            : "border border-[var(--border)] group-hover:shadow-[var(--shadow-card)]"
        )}
      >
        <Link href={`/spaces/${space.slug}`} className="block h-full w-full">
          <img
            src={space.heroImage}
            alt={cleanTitle}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 opacity-75 transition-opacity group-hover:opacity-90" />
        </Link>

        {/* Top-Left Translucent Gallery Pills */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5 pr-20">
          <span className="rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-medium text-[#111111] shadow-sm backdrop-blur-md">
            {txLabel}
          </span>
          {space.verificationStatus === "VERIFIED" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#13795b] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
              <SealCheck size={12} weight="fill" />
              {DICT[locale].badges.verified}
            </span>
          )}
          {space.boostTier === "SIGNATURE" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#111111]/85 px-2.5 py-1 text-[11px] font-medium text-[#f5dfb0] backdrop-blur-md">
              <Sparkle size={11} weight="fill" />
              {DICT[locale].badges.signature}
            </span>
          )}
          {space.status !== "ACTIVE" && (
            <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
              {space.status.replace("_", " ")}
            </span>
          )}
        </div>

        {/* Top-Right Quick Actions */}
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleCompare(space.id)}
            aria-label={isCompared ? "Remove from compare" : "Add to compare"}
            title="Compare side-by-side"
            className={cn(
              "pressable flex h-8 w-8 items-center justify-center rounded-full shadow-sm backdrop-blur-md",
              isCompared
                ? "bg-[#111111] text-white"
                : "bg-white/88 text-[#111111] hover:bg-white"
            )}
          >
            <Scales size={14} weight={isCompared ? "bold" : "regular"} />
          </button>
          <button
            type="button"
            onClick={() => toggleSave(space.id)}
            aria-label={isSaved ? "Remove bookmark" : "Save space"}
            title="Save to shortlist"
            className={cn(
              "pressable flex h-8 w-8 items-center justify-center rounded-full shadow-sm backdrop-blur-md",
              isSaved
                ? "bg-[#13795b] text-white"
                : "bg-white/88 text-[#111111] hover:bg-white"
            )}
          >
            <BookmarkSimple size={14} weight={isSaved ? "fill" : "regular"} />
          </button>
        </div>
      </div>

      {/* Airy Gallery Caption Typography Below Frame */}
      <Link href={`/spaces/${space.slug}`} className="mt-3 block space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--fg-muted)]">
            <span className="truncate font-medium text-[var(--fg)]">
              {space.zone}, {space.city}
            </span>
            {space.mrtDistanceMeters !== null && space.mrtDistanceMeters <= 1000 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[var(--emerald)]">
                <Train size={11} weight="bold" />
                {space.mrtDistanceMeters}m
              </span>
            )}
          </div>
          <span className="tabular shrink-0 text-[13.5px] font-semibold text-[var(--fg)]">
            {formatPriceWithUnit(space.priceAmountBdt, space.priceUnit, currency, locale)}
          </span>
        </div>

        <h3 className="line-clamp-1 font-[family-name:var(--font-sans)] text-[14.5px] font-medium tracking-[-0.01em] text-[var(--fg)] transition-colors group-hover:text-[var(--emerald)]">
          {cleanTitle}
        </h3>

        <div className="tabular flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--fg-muted)]">
          <span>{formatArea(space.availableAreaSqft, areaUnit, locale)}</span>
          <span>&bull;</span>
          <span>{space.powerLoadKva} KVA</span>
          <span>&bull;</span>
          <span>{space.zoningAuthority}</span>
          {space.fireNocVerified && (
            <>
              <span>&bull;</span>
              <span className="text-[var(--emerald)]">Fire NOC</span>
            </>
          )}
        </div>
      </Link>
    </article>
  );
}
