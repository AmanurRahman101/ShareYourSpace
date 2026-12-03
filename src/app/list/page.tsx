"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Buildings,
  CheckCircle,
  MapPin,
  SealCheck,
  Sparkle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { computeTrueOccupancyCost } from "@/modules/catalog/finance";
import { formatMoney, SQFT_PER_KATHA } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

const InteractiveCommercialMap = dynamic(
  () =>
    import("@/components/map/InteractiveCommercialMap").then(
      (m) => m.InteractiveCommercialMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[340px] w-full animate-pulse bg-[var(--bg-subtle)]" />
    ),
  }
);

const ZONE_PRESETS: Record<string, { city: string; lat: number; lng: number; mrt: string }> = {
  "Gulshan 2": { city: "Dhaka", lat: 23.7949, lng: 90.4143, mrt: "Hatirjheel / Farmgate Link" },
  "Gulshan 1": { city: "Dhaka", lat: 23.7808, lng: 90.4169, mrt: "Hatirjheel Water Taxi" },
  Banani: { city: "Dhaka", lat: 23.7937, lng: 90.4066, mrt: "Banani Express Shuttle" },
  Motijheel: { city: "Dhaka", lat: 23.7294, lng: 90.4188, mrt: "Motijheel MRT-6 Station" },
  Tejgaon: { city: "Dhaka", lat: 23.7712, lng: 90.4052, mrt: "Karwan Bazar MRT-6 Station" },
  Dhanmondi: { city: "Dhaka", lat: 23.7465, lng: 90.3712, mrt: "Shahbagh MRT-6 Station" },
  Uttara: { city: "Dhaka", lat: 23.8617, lng: 90.4002, mrt: "Uttara Center MRT-6 Station" },
  "Purbachal CBD": { city: "Dhaka", lat: 23.8548, lng: 90.4958, mrt: "Proposed MRT-1 Terminal" },
  "Tongi - Gazipur Highway": { city: "Gazipur", lat: 23.9462, lng: 90.3827, mrt: "BRT Gazipur Line" },
  "Agrabad C/A": { city: "Chattogram", lat: 22.3238, lng: 91.8124, mrt: "Chittagong Port Access" },
  Zindabazar: { city: "Sylhet", lat: 24.8949, lng: 91.8687, mrt: "Sylhet Central Hub" },
};

const PHOTO_PRESETS = [
  { label: "Gulshan Glass Tower", url: "/images/spaces/hero-gulshan-tower.jpg" },
  { label: "Executive Penthouse", url: "/images/spaces/office-banani-penthouse.jpg" },
  { label: "Luxury Flagship Retail", url: "/images/spaces/retail-banani-flagship.jpg" },
  { label: "Shared Flex Lounge", url: "/images/spaces/coworking-gulshan-flex.jpg" },
  { label: "LEED Logistics Warehouse", url: "/images/spaces/warehouse-gazipur-leed.jpg" },
  { label: "Tejgaon Innovation Loft", url: "/images/spaces/office-tejgaon-tech.jpg" },
  { label: "Motijheel Financial Tower", url: "/images/spaces/office-motijheel-hq.jpg" },
  { label: "Purbachal Commercial Plot", url: "/images/spaces/land-purbachal-cbd.jpg" },
];

const AMENITY_CHOICES = [
  "100% Generator Backup",
  "Central VRF HVAC",
  "Dedicated Substation",
  "Basement Car Parking",
  "40ft Container Truck Access",
  "Dual-ISP Redundant Fiber",
  "24/7 Biometric Security",
  "Fire Hydrant & Sprinklers",
  "Furnished Turnkey Fit-Out",
];

export default function ListSpaceWizardPage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    loginDemo,
    openAuthModal,
    openCheckout,
    platformSettings,
    currency,
    locale,
  } = useApp();

  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [published, setPublished] = useState<{ id: string; slug: string; title: string } | null>(null);

  // Form state
  const [transactionType, setTransactionType] = useState<"LEASE" | "RENT" | "BUY" | "SHARE" | "JV">("LEASE");
  const [mandateType, setMandateType] = useState<"OPEN" | "MANAGED_BROKERAGE" | "MANAGED_FLEX">("OPEN");
  const [category, setCategory] = useState<"OFFICE" | "RETAIL" | "WAREHOUSE" | "INDUSTRIAL" | "COWORKING" | "LAND">("OFFICE");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    const titleEl = document.getElementById("sp-title") as HTMLInputElement | null;
    const summaryEl = document.getElementById("sp-summary") as HTMLInputElement | null;
    const descEl = document.getElementById("sp-desc") as HTMLTextAreaElement | null;
    if (titleEl?.value) setTitle(titleEl.value);
    if (summaryEl?.value) setSummary(summaryEl.value);
    if (descEl?.value) setDescription(descEl.value);
    setHydrated(true);
  }, []);

  const [zone, setZone] = useState("Gulshan 2");
  const [city, setCity] = useState("Dhaka");
  const [address, setAddress] = useState("Plot 24, Gulshan Avenue, Dhaka 1212");
  const [lat, setLat] = useState(23.7949);
  const [lng, setLng] = useState(90.4143);
  const [nearestMrtStation, setNearestMrtStation] = useState("Hatirjheel / Farmgate Link");
  const [mrtDistanceMeters, setMrtDistanceMeters] = useState(950);

  const [totalAreaSqft, setTotalAreaSqft] = useState(4800);
  const [minDivisibleSqft, setMinDivisibleSqft] = useState(2400);
  const [floorNumber, setFloorNumber] = useState("Level 9");
  const [totalFloors, setTotalFloors] = useState(16);
  const [buildingGrade, setBuildingGrade] = useState<"A+" | "A" | "B" | "C">("A");
  const [powerLoadKva, setPowerLoadKva] = useState(500);
  const [generatorBackupPct, setGeneratorBackupPct] = useState(100);
  const [parkingSlots, setParkingSlots] = useState(6);
  const [approachRoadWidthFt, setApproachRoadWidthFt] = useState(80);
  const [ceilingHeightFt, setCeilingHeightFt] = useState(12);
  const [liftsCount, setLiftsCount] = useState(3);
  const [zoningAuthority, setZoningAuthority] = useState<"RAJUK" | "CDA" | "KDA" | "BEPZA" | "CITY_CORP" | "SCC">("RAJUK");
  const [fireNocVerified, setFireNocVerified] = useState(true);
  const [difeCompliant, setDifeCompliant] = useState(false);
  const [tradeLicenseEligible, setTradeLicenseEligible] = useState(true);
  const [amenities, setAmenities] = useState<string[]>([
    "100% Generator Backup",
    "Basement Car Parking",
    "Fire Hydrant & Sprinklers",
  ]);

  const [priceUnit, setPriceUnit] = useState<"TOTAL" | "PER_SQFT_MO" | "PER_MONTH" | "PER_DESK_MO" | "PER_DAY">("PER_SQFT_MO");
  const [priceAmountBdt, setPriceAmountBdt] = useState(185);
  const [advanceMonths, setAdvanceMonths] = useState(6);
  const [salamiAmountBdt, setSalamiAmountBdt] = useState(0);
  const [serviceChargePerSqftBdt, setServiceChargePerSqftBdt] = useState(22);
  const [annualEscalationPct, setAnnualEscalationPct] = useState(5);
  const [minLeaseMonths, setMinLeaseMonths] = useState(24);
  const [ndaRequiredForDocs, setNdaRequiredForDocs] = useState(true);
  const [heroImage, setHeroImage] = useState(PHOTO_PRESETS[0].url);

  const previewCost = useMemo(
    () =>
      computeTrueOccupancyCost({
        transactionType,
        priceAmountBdt,
        priceUnit,
        areaSqft: totalAreaSqft,
        advanceMonths,
        salamiAmountBdt,
        serviceChargePerSqftBdt,
        annualEscalationPct,
        estimatedCapRatePct: 8.2,
      }),
    [
      transactionType,
      priceAmountBdt,
      priceUnit,
      totalAreaSqft,
      advanceMonths,
      salamiAmountBdt,
      serviceChargePerSqftBdt,
      annualEscalationPct,
    ]
  );

  function handleZoneSelect(z: string) {
    setZone(z);
    const preset = ZONE_PRESETS[z];
    if (preset) {
      setCity(preset.city);
      setLat(preset.lat);
      setLng(preset.lng);
      setNearestMrtStation(preset.mrt);
    }
  }

  function toggleAmenity(a: string) {
    setAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  }

  function validateStep(currentStep: number): boolean {
    if (currentStep === 1) {
      if (title.trim().length < 4) {
        setStepError("Listing headline is required (at least 4 characters).");
        return false;
      }
    } else if (currentStep === 2) {
      if (address.trim().length < 4) {
        setStepError("Exact street or plot address is required.");
        return false;
      }
    } else if (currentStep === 3) {
      if (!Number.isFinite(totalAreaSqft) || totalAreaSqft < 100) {
        setStepError("Total commercial area must be at least 100 sqft.");
        return false;
      }
    } else if (currentStep === 4) {
      if (!Number.isFinite(priceAmountBdt) || priceAmountBdt <= 0) {
        setStepError("Asking price must be greater than 0 BDT.");
        return false;
      }
    }
    setStepError(null);
    return true;
  }

  function goToStep(targetStep: number) {
    if (targetStep > step) {
      for (let s = 1; s < targetStep; s += 1) {
        if (!validateStep(s)) {
          setStep(s);
          return;
        }
      }
    }
    setStepError(null);
    setStep(targetStep);
  }

  async function submitListing() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || `${zone} Grade-${buildingGrade} Commercial ${category}`,
          summary:
            summary.trim() ||
            `Verified ${totalAreaSqft.toLocaleString()} sqft commercial space in ${zone}, ${city} with ${powerLoadKva} KVA power.`,
          description:
            description.trim() ||
            `Institutional commercial property located at ${address}. Features ${powerLoadKva} KVA substation, ${generatorBackupPct}% generator backup, ${parkingSlots} parking bays, and ${zoningAuthority} commercial zoning.`,
          transactionType,
          category,
          city,
          zone,
          address,
          lat,
          lng,
          nearestMrtStation,
          mrtDistanceMeters,
          totalAreaSqft,
          minDivisibleSqft,
          floorNumber,
          totalFloors,
          buildingGrade,
          powerLoadKva,
          generatorBackupPct,
          parkingSlots,
          approachRoadWidthFt,
          ceilingHeightFt,
          liftsCount,
          amenities,
          heroImage,
          priceAmountBdt,
          priceUnit,
          advanceMonths,
          salamiAmountBdt,
          serviceChargePerSqftBdt,
          annualEscalationPct,
          minLeaseMonths,
          negotiable: true,
          zoningAuthority,
          fireNocVerified,
          difeCompliant,
          tradeLicenseEligible,
          ndaRequiredForDocs,
          mandateType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not publish space.");
        return;
      }
      setPublished({
        id: data.space.id,
        slug: data.space.slug,
        title: data.space.title,
      });
      toast.success("Your commercial space is now live on the 3D map and catalog.");
    } catch {
      toast.error("Network error while publishing commercial space.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublish() {
    for (let s = 1; s <= 4; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }
    let activeUser = user;
    if (!activeUser && authLoading) {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (meRes.ok) {
          const meData = await meRes.json().catch(() => ({}));
          activeUser = meData.user ?? null;
        }
      } catch {
        activeUser = null;
      }
    }
    if (!activeUser) {
      openAuthModal({
        mode: "login",
        title: "Sign in to publish your listing",
        description:
          "Sign in as a Landlord or Broker to publish this commercial space live onto the 3D map.",
        pendingAction: async () => {
          await submitListing();
        },
      });
      return;
    }
    await submitListing();
  }

  if (published) {
    return (
      <div className="min-h-[calc(100dvh-72px)] bg-[var(--bg)] py-16">
        <div className="mx-auto max-w-2xl px-4">
          <div className="rounded-3xl border border-[var(--emerald)]/40 bg-[var(--bg-card)] p-8 shadow-xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--emerald-soft)] text-[var(--emerald)]">
              <CheckCircle size={32} weight="fill" />
            </div>
            <h1 className="mt-5 text-3xl font-normal tracking-[-0.03em] text-[var(--fg)]">
              Space published live across Bangladesh
            </h1>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">
              <strong>{published.title}</strong> is immediately searchable in the catalog and plotted on the live 3D commercial map.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/spaces/${published.slug}`}
                className="btn-pill-primary inline-flex items-center gap-2 px-6 py-3 text-sm"
              >
                <span>View Live Listing</span>
                <ArrowRight size={15} weight="bold" />
              </Link>
              <Link
                href="/dashboard"
                className="btn-pill-secondary inline-flex items-center gap-2 px-6 py-3 text-sm"
              >
                Open Seller Dashboard
              </Link>
            </div>

            {/* Optional Monetization Upgrade */}
            <div className="mt-7 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-6 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  openCheckout({
                    title: "Boost to Signature 3D Spotlight",
                    description: `Top corridor placement & illuminated champagne pin for ${published.title}.`,
                    amountBdt: platformSettings.signature_boost_price_bdt,
                    paymentType: "LISTING_BOOST",
                    spaceId: published.id,
                    metadata: { boostTier: "SIGNATURE" },
                    onDone: () => router.push(`/spaces/${published.slug}`),
                  })
                }
                className="pressable rounded-2xl border border-[var(--champagne)]/50 bg-[var(--champagne-soft)] p-4 text-left"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--fg)]">
                  <Sparkle size={18} weight="fill" className="text-[var(--champagne)]" />
                  Signature Boost ({formatMoney(platformSettings.signature_boost_price_bdt, currency, locale, false, platformSettings.usd_exchange_rate)})
                </div>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">
                  30-day top placement + gold 3D map pin via bKash / Nagad.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  openCheckout({
                    title: "Order Physical & RAJUK Verification",
                    description: `On-site laser sqft measurement, Fire NOC check & Verified Shield for ${published.title}.`,
                    amountBdt: platformSettings.verification_audit_price_bdt,
                    paymentType: "VERIFICATION_AUDIT",
                    spaceId: published.id,
                    onDone: () => router.push(`/spaces/${published.slug}`),
                  })
                }
                className="pressable rounded-2xl border border-[var(--emerald)]/40 bg-[var(--emerald-soft)] p-4 text-left"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--fg)]">
                  <SealCheck size={18} weight="fill" className="text-[var(--emerald)]" />
                  Order SYS Audit ({formatMoney(platformSettings.verification_audit_price_bdt, currency, locale, false, platformSettings.usd_exchange_rate)})
                </div>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">
                  Unlock Verified Trust Shield (3x higher corporate LOIs).
                </p>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
      <div className="mx-auto max-w-[960px] px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-normal tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
              Publish a commercial or shared space
            </h1>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">
              Free standard listing. Goes live on the 3D map and catalog in under 3 minutes.
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => loginDemo("SELLER")}
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              1-Click Sign In as Landlord Demo
            </button>
          )}
        </div>

        {/* Step Progress Track */}
        <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {["1. Intent", "2. Map Pin", "3. Specs", "4. Pricing", "5. Media"].map((label, idx) => {
            const s = idx + 1;
            const active = s === step;
            const done = s < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => goToStep(s)}
                className={cn(
                  "pressable rounded-full border px-3 py-2 text-center text-xs font-medium transition-colors",
                  active
                    ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                    : done
                    ? "border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--fg)]"
                    : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-6 sm:p-8">
          {stepError && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
            >
              {stepError}
            </div>
          )}
          {/* STEP 1: INTENT & IDENTITY */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 text-sm font-semibold text-[var(--fg)]">
                  How do you want to transact this space?
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {(["LEASE", "RENT", "BUY", "SHARE", "JV"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setTransactionType(m);
                        if (m === "BUY" || m === "JV") {
                          setPriceUnit("TOTAL");
                          setPriceAmountBdt(95000000);
                          setAdvanceMonths(0);
                        } else if (m === "SHARE") {
                          setPriceUnit("PER_DESK_MO");
                          setPriceAmountBdt(15500);
                          setAdvanceMonths(2);
                        } else {
                          setPriceUnit("PER_SQFT_MO");
                          setPriceAmountBdt(185);
                          setAdvanceMonths(6);
                        }
                      }}
                      className={cn(
                        "pressable rounded-full border py-2.5 text-center text-xs font-medium transition-colors",
                        transactionType === m
                          ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                          : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]"
                      )}
                    >
                      {m === "BUY" ? "Outright Sale" : m === "SHARE" ? "Share / Flex" : m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold text-[var(--fg)]">
                  Commercial Listing &amp; Mandate Model (Bangladesh)
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      id: "OPEN" as const,
                      title: "Free Self-Serve Listing",
                      fee: "৳0 Upfront",
                      desc: "Publish free; buyers unlock direct phone via Lead Credits.",
                    },
                    {
                      id: "MANAGED_BROKERAGE" as const,
                      title: "Managed Corporate Mandate",
                      fee: `${platformSettings.brokerage_lease_months} mo rent / ${platformSettings.brokerage_sale_fee_pct}% on close`,
                      desc: "৳0 upfront + complimentary RAJUK audit & MNC tenant pitching.",
                    },
                    {
                      id: "MANAGED_FLEX" as const,
                      title: "Managed Flex Subdivision",
                      fee: `${platformSettings.managed_flex_share_pct}% monthly share`,
                      desc: "Turn an idle full floor into turnkey managed suites we operate.",
                    },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMandateType(m.id)}
                      className={cn(
                        "pressable flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors",
                        mandateType === m.id
                          ? "border-[var(--cta)] bg-[var(--bg-elevated)] ring-1 ring-[var(--cta)]"
                          : "border-[var(--border)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]"
                      )}
                    >
                      <div className="text-xs font-semibold text-[var(--fg)]">{m.title}</div>
                      <div className="tabular mt-0.5 text-xs font-medium text-[var(--emerald)]">
                        {m.fee}
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[var(--fg-muted)]">
                        {m.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold text-[var(--fg)]">
                  Commercial Category
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {(["OFFICE", "RETAIL", "WAREHOUSE", "INDUSTRIAL", "COWORKING", "LAND"] as const).map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCategory(c)}
                        className={cn(
                          "pressable flex items-center gap-2 rounded-full border px-4 py-2.5 text-left text-xs font-medium transition-colors",
                          category === c
                            ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                            : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]"
                        )}
                      >
                        <Buildings size={16} />
                        {c}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="sp-title" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                  Listing Headline
                </label>
                <input
                  id="sp-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (stepError) setStepError(null);
                  }}
                  placeholder="e.g. Gulshan Avenue Level 9 Grade-A Corporate Floorplate"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="sp-summary" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                  One-Line Executive Highlight
                </label>
                <input
                  id="sp-summary"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="e.g. Column-free 4,800 sqft with 500 KVA substation, Fire NOC, and 6 basement parks."
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="sp-desc" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                  Detailed Architectural &amp; Operational Description
                </label>
                <textarea
                  id="sp-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Highlight floor efficiency, elevator lobby, fit-out condition, truck approach, and neighborhood advantages..."
                  className="field-input"
                />
              </div>
            </div>
          )}

          {/* STEP 2: LOCATION & INTERACTIVE MAP PIN-PICKER */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sp-zone" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                    Commercial Corridor / Zone
                  </label>
                  <select
                    id="sp-zone"
                    value={zone}
                    onChange={(e) => handleZoneSelect(e.target.value)}
                    className="field-input"
                  >
                    {Object.keys(ZONE_PRESETS).map((z) => (
                      <option key={z} value={z}>
                        {z} ({ZONE_PRESETS[z].city})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sp-addr" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                    Exact Street / Plot Address
                  </label>
                  <input
                    id="sp-addr"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="sp-mrt" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                    Nearest MRT / Highway Node
                  </label>
                  <input
                    id="sp-mrt"
                    type="text"
                    value={nearestMrtStation}
                    onChange={(e) => setNearestMrtStation(e.target.value)}
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="sp-mrtd" className="mb-1 block text-sm font-semibold text-[var(--fg)]">
                    Distance to Transit (Meters)
                  </label>
                  <input
                    id="sp-mrtd"
                    type="number"
                    value={mrtDistanceMeters}
                    onChange={(e) => setMrtDistanceMeters(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)]">
                <div className="h-[340px] w-full">
                  <InteractiveCommercialMap
                    pickerMode
                    pickedCoords={{ lat, lng }}
                    onPickCoordinates={(newLat, newLng) => {
                      setLat(newLat);
                      setLng(newLng);
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                <MapPin size={15} className="text-[var(--emerald)]" />
                <span className="tabular">
                  Locked Coordinates: {lat.toFixed(5)}° N, {lng.toFixed(5)}° E ({city})
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: BANGLADESH COMMERCIAL SPECS & COMPLIANCE */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="sp-sqft" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Total Area (Sqft)
                  </label>
                  <input
                    id="sp-sqft"
                    type="number"
                    value={totalAreaSqft}
                    onChange={(e) => setTotalAreaSqft(Math.max(100, Number(e.target.value)))}
                    className="field-input tabular"
                  />
                  <span className="tabular mt-1 block text-xs font-medium text-[var(--emerald)]">
                    = {(totalAreaSqft / SQFT_PER_KATHA).toFixed(2)} Katha
                  </span>
                </div>

                <div>
                  <label htmlFor="sp-div" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Min Divisible Sqft (Shared)
                  </label>
                  <input
                    id="sp-div"
                    type="number"
                    value={minDivisibleSqft}
                    onChange={(e) => setMinDivisibleSqft(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-fl" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Floor / Level
                  </label>
                  <input
                    id="sp-fl"
                    type="text"
                    value={floorNumber}
                    onChange={(e) => setFloorNumber(e.target.value)}
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="sp-grade" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Building Grade
                  </label>
                  <select
                    id="sp-grade"
                    value={buildingGrade}
                    onChange={(e) => setBuildingGrade(e.target.value as "A+" | "A" | "B" | "C")}
                    className="field-input"
                  >
                    <option value="A+">Grade A+ Institutional</option>
                    <option value="A">Grade A Modern</option>
                    <option value="B">Grade B Standard</option>
                    <option value="C">Grade C Utility</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sp-kva" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Substation Power (KVA)
                  </label>
                  <input
                    id="sp-kva"
                    type="number"
                    value={powerLoadKva}
                    onChange={(e) => setPowerLoadKva(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-park" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Captive Car Parking
                  </label>
                  <input
                    id="sp-park"
                    type="number"
                    value={parkingSlots}
                    onChange={(e) => setParkingSlots(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-road" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Approach Road Width (ft)
                  </label>
                  <input
                    id="sp-road"
                    type="number"
                    value={approachRoadWidthFt}
                    onChange={(e) => setApproachRoadWidthFt(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-ceil" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Clear Ceiling Height (ft)
                  </label>
                  <input
                    id="sp-ceil"
                    type="number"
                    step="0.5"
                    value={ceilingHeightFt}
                    onChange={(e) => setCeilingHeightFt(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-zone-auth" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Zoning Authority
                  </label>
                  <select
                    id="sp-zone-auth"
                    value={zoningAuthority}
                    onChange={(e) =>
                      setZoningAuthority(
                        e.target.value as "RAJUK" | "CDA" | "KDA" | "BEPZA" | "CITY_CORP" | "SCC"
                      )
                    }
                    className="field-input"
                  >
                    <option value="RAJUK">RAJUK (Dhaka)</option>
                    <option value="CDA">CDA (Chattogram)</option>
                    <option value="BEPZA">BEPZA / Economic Zone</option>
                    <option value="KDA">KDA (Khulna)</option>
                    <option value="SCC">SCC (Sylhet)</option>
                    <option value="CITY_CORP">City Corporation Commercial</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={fireNocVerified}
                    onChange={(e) => setFireNocVerified(e.target.checked)}
                    className="h-4 w-4 accent-[var(--emerald)]"
                  />
                  Fire Service NOC Ready
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={difeCompliant}
                    onChange={(e) => setDifeCompliant(e.target.checked)}
                    className="h-4 w-4 accent-[var(--emerald)]"
                  />
                  DIFE / Factory Compliant
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={tradeLicenseEligible}
                    onChange={(e) => setTradeLicenseEligible(e.target.checked)}
                    className="h-4 w-4 accent-[var(--emerald)]"
                  />
                  Commercial Trade License Eligible
                </label>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--fg-muted)]">
                  Building Amenities
                </div>
                <div className="flex flex-wrap gap-2">
                  {AMENITY_CHOICES.map((a) => {
                    const on = amenities.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAmenity(a)}
                        className={cn(
                          "pressable rounded-xl border px-3 py-1.5 text-xs font-medium",
                          on
                            ? "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald)]"
                            : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)]"
                        )}
                      >
                        {a}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: TRANSPARENT BANGLADESH PRICING */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sp-punit" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Pricing Basis
                  </label>
                  <select
                    id="sp-punit"
                    value={priceUnit}
                    onChange={(e) =>
                      setPriceUnit(
                        e.target.value as "TOTAL" | "PER_SQFT_MO" | "PER_MONTH" | "PER_DESK_MO" | "PER_DAY"
                      )
                    }
                    className="field-input"
                  >
                    <option value="PER_SQFT_MO">BDT per Sqft / Month</option>
                    <option value="PER_MONTH">Fixed BDT / Month</option>
                    <option value="TOTAL">Total Acquisition Price (BDT)</option>
                    <option value="PER_DESK_MO">BDT per Desk / Month (Shared)</option>
                    <option value="PER_DAY">BDT per Day (Pop-Up / Event)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sp-pamt" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Asking Rate / Price (BDT)
                  </label>
                  <input
                    id="sp-pamt"
                    type="number"
                    value={priceAmountBdt}
                    onChange={(e) => setPriceAmountBdt(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-adv" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Advance / Security Deposit (Months)
                  </label>
                  <input
                    id="sp-adv"
                    type="number"
                    value={advanceMonths}
                    onChange={(e) => setAdvanceMonths(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-sal" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Salami / Goodwill (BDT, 0 if none)
                  </label>
                  <input
                    id="sp-sal"
                    type="number"
                    value={salamiAmountBdt}
                    onChange={(e) => setSalamiAmountBdt(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-svc" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Monthly Service Charge (BDT/sqft)
                  </label>
                  <input
                    id="sp-svc"
                    type="number"
                    value={serviceChargePerSqftBdt}
                    onChange={(e) => setServiceChargePerSqftBdt(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>

                <div>
                  <label htmlFor="sp-esc" className="mb-1 block text-xs font-semibold text-[var(--fg)]">
                    Annual Rent Escalation (%)
                  </label>
                  <input
                    id="sp-esc"
                    type="number"
                    step="0.5"
                    value={annualEscalationPct}
                    onChange={(e) => setAnnualEscalationPct(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>
              </div>

              {/* Live Buyer Transparency Preview */}
              <div className="rounded-2xl border border-[var(--emerald)]/35 bg-[var(--emerald-soft)] p-5">
                <div className="text-xs font-bold text-[var(--emerald)]">
                  Live Preview: What Corporate Buyers Will See
                </div>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <div className="text-xs text-[var(--fg-muted)]">Effective Monthly Outflow</div>
                    <div className="tabular text-lg font-bold text-[var(--fg)]">
                      {formatMoney(previewCost.monthlyTotalOutflowBdt, currency, locale, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--fg-muted)]">Day-1 Upfront Cash</div>
                    <div className="tabular text-lg font-bold text-[var(--champagne)]">
                      {formatMoney(previewCost.totalUpfrontCashBdt, currency, locale, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--fg-muted)]">3-Year Commitment</div>
                    <div className="tabular text-lg font-bold text-[var(--fg)]">
                      {formatMoney(previewCost.threeYearTotalCommitmentBdt, currency, locale, true)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: ARCHITECTURAL MEDIA & PUBLISH */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 text-sm font-semibold text-[var(--fg)]">
                  Select Primary Architectural Photo
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {PHOTO_PRESETS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setHeroImage(p.url)}
                      className={cn(
                        "pressable overflow-hidden rounded-xl border-2 text-left",
                        heroImage === p.url
                          ? "border-[var(--emerald)]"
                          : "border-transparent opacity-75 hover:opacity-100"
                      )}
                    >
                      <img src={p.url} alt={p.label} className="aspect-[16/10] w-full object-cover" />
                      <div className="truncate bg-[var(--bg-elevated)] px-2 py-1.5 text-xs font-medium text-[var(--fg)]">
                        {p.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[var(--fg)]">
                <input
                  type="checkbox"
                  checked={ndaRequiredForDocs}
                  onChange={(e) => setNdaRequiredForDocs(e.target.checked)}
                  className="h-4 w-4 accent-[var(--emerald)]"
                />
                Require 1-Click Digital NDA before unlocking RAJUK / Khatian legal papers
              </label>
            </div>
          )}

          {/* Wizard Footer Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-[var(--border)] pt-5">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="btn-pill-secondary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm disabled:opacity-40"
            >
              <ArrowLeft size={15} />
              Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                disabled={!hydrated}
                onClick={() => goToStep(Math.min(5, step + 1))}
                className="btn-pill-primary inline-flex items-center gap-1.5 px-6 py-2.5 text-sm"
              >
                Continue
                <ArrowRight size={15} weight="bold" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handlePublish}
                className="btn-pill-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:opacity-60"
              >
                <CheckCircle size={17} weight="bold" />
                {submitting ? "Publishing..." : "Publish Free Listing Live"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
