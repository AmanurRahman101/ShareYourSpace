"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  MagnifyingGlass,
  MapTrifold,
  SquaresFour,
  SplitHorizontal,
  SealCheck,
  FireExtinguisher,
  Train,
  Lightning,
  SlidersHorizontal,
  ArrowCounterClockwise,
  WarningCircle,
  CaretDown,
  X,
} from "@phosphor-icons/react";
import { SpaceCard, type SpaceCardItem } from "@/components/spaces/SpaceCard";
import { useApp } from "@/components/providers/AppProvider";
import { DICT } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

const InteractiveCommercialMap = dynamic(
  () =>
    import("@/components/map/InteractiveCommercialMap").then(
      (m) => m.InteractiveCommercialMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full animate-pulse bg-[var(--bg-subtle)]" />
    ),
  }
);

const TX_OPTIONS = ["ALL", "LEASE", "RENT", "BUY", "SHARE", "JV"] as const;
const CAT_OPTIONS = ["ALL", "OFFICE", "RETAIL", "WAREHOUSE", "INDUSTRIAL", "COWORKING", "LAND"] as const;
const CITY_OPTIONS = ["ALL", "Dhaka", "Gazipur", "Narayanganj", "Chattogram", "Sylhet"] as const;

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, areaUnit, setAreaUnit } = useApp();
  const t = DICT[locale];

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [tx, setTx] = useState(searchParams.get("tx") || "ALL");
  const [category, setCategory] = useState(searchParams.get("category") || "ALL");
  const [city, setCity] = useState(searchParams.get("city") || "ALL");
  const [zone, setZone] = useState(searchParams.get("zone") || "");
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get("verified") === "true");
  const [fireOnly, setFireOnly] = useState(searchParams.get("fireNoc") === "true");
  const [nearMrt, setNearMrt] = useState(searchParams.get("nearMrt") === "true");
  const [minKva, setMinKva] = useState(Number(searchParams.get("minKva") || 0) || 0);
  const [sort, setSort] = useState(searchParams.get("sort") || "featured");
  const [viewMode, setViewMode] = useState<"split" | "grid" | "map">("split");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [hydrated, setHydrated] = useState(false);
  const [spaces, setSpaces] = useState<SpaceCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const didMountRef = useRef(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (tx !== "ALL") p.set("tx", tx);
    if (category !== "ALL") p.set("category", category);
    if (city !== "ALL") p.set("city", city);
    if (zone.trim()) p.set("zone", zone.trim());
    if (verifiedOnly) p.set("verified", "true");
    if (fireOnly) p.set("fireNoc", "true");
    if (nearMrt) p.set("nearMrt", "true");
    if (minKva > 0) p.set("minKva", String(minKva));
    if (sort !== "featured") p.set("sort", sort);

    const nextQs = p.toString();
    const targetUrl = nextQs ? `/explore?${nextQs}` : "/explore";
    if (typeof window !== "undefined") {
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== targetUrl) {
        router.replace(targetUrl, { scroll: false });
      }
    }
  }, [q, tx, category, city, zone, verifiedOnly, fireOnly, nearMrt, minKva, sort, router]);

  const loadSpaces = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const p = new URLSearchParams();
      if (q.trim()) p.set("q", q.trim());
      if (tx !== "ALL") p.set("tx", tx);
      if (category !== "ALL") p.set("category", category);
      if (city !== "ALL") p.set("city", city);
      if (zone.trim()) p.set("zone", zone.trim());
      if (verifiedOnly) p.set("verified", "true");
      if (fireOnly) p.set("fireNoc", "true");
      if (nearMrt) p.set("nearMrt", "true");
      if (minKva > 0) p.set("minKva", String(minKva));
      p.set("sort", sort);

      const res = await fetch(`/api/spaces?${p.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setLoadError(body.error || "Unable to load commercial spaces right now.");
        setSpaces([]);
        return;
      }
      const data = await res.json();
      setSpaces(data.spaces || []);
    } catch {
      setLoadError("Network error while fetching commercial listings. Please retry.");
      setSpaces([]);
    } finally {
      setLoading(false);
    }
  }, [q, tx, category, city, zone, verifiedOnly, fireOnly, nearMrt, minKva, sort]);

  useEffect(() => {
    const timer = setTimeout(loadSpaces, 160);
    return () => clearTimeout(timer);
  }, [loadSpaces]);

  function resetAll() {
    setQ("");
    setTx("ALL");
    setCategory("ALL");
    setCity("ALL");
    setZone("");
    setVerifiedOnly(false);
    setFireOnly(false);
    setNearMrt(false);
    setMinKva(0);
    setSort("featured");
  }

  const activeFilterCount =
    (tx !== "ALL" ? 1 : 0) +
    (category !== "ALL" ? 1 : 0) +
    (city !== "ALL" ? 1 : 0) +
    (zone.trim() ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (fireOnly ? 1 : 0) +
    (nearMrt ? 1 : 0) +
    (minKva > 0 ? 1 : 0);

  return (
    <div className="flex min-h-[calc(100dvh-68px)] flex-col bg-[var(--bg)]">
      {/* Sticky Minimalist Gallery Filter Bar */}
      <div className="sticky top-[68px] z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 sm:backdrop-blur-xl">
        <div className="mx-auto max-w-[1440px] space-y-2.5 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Pill */}
            <div className="relative min-w-[200px] flex-1">
              <MagnifyingGlass
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
              />
              <input
                type="search"
                aria-label="Search commercial spaces"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search Gulshan, Motijheel MRT, Gazipur warehouse..."
                className="h-10 w-full rounded-full border border-transparent bg-[var(--bg-subtle)] pl-9 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:bg-[var(--bg-elevated)] focus:outline-none"
              />
            </div>

            {/* Mobile Filter Drawer Trigger & List/Map Toggle */}
            <button
              type="button"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="pressable inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 text-xs font-medium text-[var(--fg)] md:hidden"
            >
              <SlidersHorizontal size={14} />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
            </button>

            <div className="flex h-10 items-center rounded-full bg-[var(--bg-subtle)] p-1 lg:hidden">
              <button
                type="button"
                aria-pressed={viewMode !== "map"}
                onClick={() => setViewMode("split")}
                className={cn(
                  "pressable rounded-full px-3 py-1.5 text-xs font-medium",
                  viewMode !== "map"
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "text-[var(--fg-muted)]"
                )}
              >
                List
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "map"}
                onClick={() => setViewMode("map")}
                className={cn(
                  "pressable rounded-full px-3 py-1.5 text-xs font-medium",
                  viewMode === "map"
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "text-[var(--fg-muted)]"
                )}
              >
                Map
              </button>
            </div>

            {/* Optically Centered Primary Selects (Always visible md+, collapsible on mobile) */}
            <div
              className={cn(
                "w-full flex-wrap items-center gap-2 md:flex md:w-auto",
                mobileFiltersOpen ? "flex" : "hidden"
              )}
            >
              <div className="relative inline-flex items-center">
                <select
                  aria-label="Transaction mode"
                  disabled={!hydrated}
                  value={tx}
                  onChange={(e) => setTx(e.target.value)}
                  className="h-10 appearance-none rounded-full border border-transparent bg-[var(--bg-subtle)] pl-4 pr-8 text-[13px] font-medium leading-none text-[var(--fg)] focus:border-[var(--fg)] focus:outline-none"
                >
                  {TX_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {t.tx[opt]}
                    </option>
                  ))}
                </select>
                <CaretDown
                  size={12}
                  weight="bold"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                />
              </div>

              <div className="relative inline-flex items-center">
                <select
                  aria-label="Space category"
                  disabled={!hydrated}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 appearance-none rounded-full border border-transparent bg-[var(--bg-subtle)] pl-4 pr-8 text-[13px] font-medium leading-none text-[var(--fg)] focus:border-[var(--fg)] focus:outline-none"
                >
                  {CAT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {t.cat[opt]}
                    </option>
                  ))}
                </select>
                <CaretDown
                  size={12}
                  weight="bold"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                />
              </div>

              <div className="relative inline-flex items-center">
                <select
                  aria-label="City"
                  disabled={!hydrated}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-10 appearance-none rounded-full border border-transparent bg-[var(--bg-subtle)] pl-4 pr-8 text-[13px] font-medium leading-none text-[var(--fg)] focus:border-[var(--fg)] focus:outline-none"
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c === "ALL" ? "All Cities" : c}
                    </option>
                  ))}
                </select>
                <CaretDown
                  size={12}
                  weight="bold"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                />
              </div>

              {/* Area Unit Switch */}
              <div className="flex h-10 items-center rounded-full bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  aria-pressed={areaUnit === "SQFT"}
                  onClick={() => setAreaUnit("SQFT")}
                  className={cn(
                    "pressable rounded-full px-3 py-1 text-xs font-medium",
                    areaUnit === "SQFT"
                      ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                      : "text-[var(--fg-muted)]"
                  )}
                >
                  Sqft
                </button>
                <button
                  type="button"
                  aria-pressed={areaUnit === "KATHA"}
                  onClick={() => setAreaUnit("KATHA")}
                  className={cn(
                    "pressable rounded-full px-3 py-1 text-xs font-medium",
                    areaUnit === "KATHA"
                      ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                      : "text-[var(--fg-muted)]"
                  )}
                >
                  Katha
                </button>
              </div>
            </div>

            {/* View Mode Switcher (Desktop) */}
            <div className="ml-auto hidden h-10 items-center rounded-full bg-[var(--bg-subtle)] p-1 lg:flex">
              <button
                type="button"
                aria-pressed={viewMode === "split"}
                onClick={() => setViewMode("split")}
                className={cn(
                  "pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                  viewMode === "split"
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "text-[var(--fg-muted)]"
                )}
              >
                <SplitHorizontal size={14} />
                Split
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={cn(
                  "pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                  viewMode === "grid"
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "text-[var(--fg-muted)]"
                )}
              >
                <SquaresFour size={14} />
                Grid
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "map"}
                onClick={() => setViewMode("map")}
                className={cn(
                  "pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                  viewMode === "map"
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "text-[var(--fg-muted)]"
                )}
              >
                <MapTrifold size={14} />
                Map
              </button>
            </div>
          </div>

          {/* Compliance & Infrastructure Filter Chips (always visible on md+, expanded on mobile) */}
          <div
            className={cn(
              "flex-wrap items-center gap-2 text-xs md:flex",
              mobileFiltersOpen ? "flex" : "hidden"
            )}
          >
            <span className="inline-flex items-center gap-1 font-medium text-[var(--fg-muted)]">
              <SlidersHorizontal size={13} />
              Filters:
            </span>
            <button
              type="button"
              aria-pressed={verifiedOnly}
              onClick={() => setVerifiedOnly((v) => !v)}
              className={cn(
                "pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-medium",
                verifiedOnly
                  ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <SealCheck size={13} weight={verifiedOnly ? "fill" : "regular"} />
              SYS Verified Only
            </button>
            <button
              type="button"
              aria-pressed={fireOnly}
              onClick={() => setFireOnly((v) => !v)}
              className={cn(
                "pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-medium",
                fireOnly
                  ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <FireExtinguisher size={13} />
              Fire NOC
            </button>
            <button
              type="button"
              aria-pressed={nearMrt}
              onClick={() => setNearMrt((v) => !v)}
              className={cn(
                "pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-medium",
                nearMrt
                  ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <Train size={13} />
              Near MRT (&le;1 km)
            </button>
            <button
              type="button"
              aria-pressed={minKva >= 500}
              onClick={() => setMinKva((v) => (v === 500 ? 0 : 500))}
              className={cn(
                "pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-medium",
                minKva >= 500
                  ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <Lightning size={13} />
              500+ KVA Power
            </button>

            {zone && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--champagne-soft)] px-3 font-medium text-[var(--champagne)]">
                Zone: {zone}
                <button
                  type="button"
                  onClick={() => setZone("")}
                  aria-label="Clear zone filter"
                  className="hover:opacity-75"
                >
                  <X size={12} weight="bold" />
                </button>
              </span>
            )}

            {(activeFilterCount > 0 || q.trim()) && (
              <button
                type="button"
                onClick={resetAll}
                className="pressable inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-[var(--fg-muted)] underline-offset-4 hover:text-[var(--fg)] hover:underline"
              >
                Clear all
              </button>
            )}

            <div className="ml-auto flex items-center gap-2.5">
              <span className="tabular text-[var(--fg-muted)]">
                {loading ? "Loading..." : `${spaces.length} spaces`}
              </span>
              <div className="relative inline-flex items-center">
                <select
                  aria-label="Sort listings"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="h-8 appearance-none rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] pl-3 pr-7 text-xs font-medium leading-none text-[var(--fg)]"
                >
                  <option value="featured">Sort: Featured &amp; Verified</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="area_desc">Largest Area First</option>
                  <option value="yield_desc">Highest Est. Yield</option>
                </select>
                <CaretDown
                  size={11}
                  weight="bold"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split-Pane / Grid / Full-Map Surface */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {viewMode !== "map" && (
          <div
            className={cn(
              "p-4 sm:p-6",
              viewMode === "split" ? "w-full lg:w-[56%]" : "w-full"
            )}
          >
            {loading ? (
              <div
                className={cn(
                  "grid gap-6",
                  viewMode === "split"
                    ? "grid-cols-1 md:grid-cols-2"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                )}
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[310px] animate-pulse rounded-[22px] bg-[var(--bg-card)]"
                  />
                ))}
              </div>
            ) : loadError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-[28px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-6 py-16 text-center"
              >
                <WarningCircle size={32} weight="fill" className="text-[var(--danger)]" />
                <h2 className="mt-3 text-xl font-normal text-[var(--fg)]">
                  Unable to load commercial spaces
                </h2>
                <p className="mt-2 max-w-md text-sm text-[var(--fg-muted)]">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={loadSpaces}
                  className="btn-pill-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium"
                >
                  <ArrowCounterClockwise size={15} weight="bold" />
                  Retry
                </button>
              </div>
            ) : spaces.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[28px] bg-[var(--bg-card)] px-6 py-20 text-center">
                <h2 className="text-xl font-normal text-[var(--fg)]">
                  No commercial spaces match these exact filters.
                </h2>
                <p className="mt-2 max-w-md text-sm text-[var(--fg-muted)]">
                  Clear the MRT distance, KVA threshold, or city constraint to broaden results across Bangladesh.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="btn-pill-primary mt-6 px-5 py-2.5 text-xs font-medium"
                >
                  <ArrowCounterClockwise size={15} weight="bold" />
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div
                className={cn(
                  "grid gap-x-6 gap-y-8",
                  viewMode === "split"
                    ? "grid-cols-1 md:grid-cols-2"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                )}
              >
                {spaces.map((sp) => (
                  <SpaceCard
                    key={sp.id}
                    space={sp}
                    highlighted={hoveredId === sp.id}
                    onHover={setHoveredId}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {viewMode !== "grid" && (
          <div
            className={cn(
              viewMode === "split"
                ? "sticky top-[168px] hidden h-[calc(100dvh-168px)] w-[44%] border-l border-[var(--border)] lg:block"
                : "h-[calc(100dvh-168px)] w-full"
            )}
          >
            <InteractiveCommercialMap
              spaces={spaces}
              hoveredSpaceId={hoveredId}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[var(--fg-muted)]">
          Loading commercial inventory...
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
