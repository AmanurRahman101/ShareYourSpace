"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AnimatedValue } from "@/components/motion/AnimatedValue";
import {
  ArrowLeft,
  BookmarkSimple,
  BuildingOffice,
  CalendarCheck,
  Car,
  CheckCircle,
  FileLock,
  FilePdf,
  FireExtinguisher,
  Handshake,
  Lightning,
  LockKey,
  MapPin,
  Phone,
  Printer,
  RoadHorizon,
  Scales,
  SealCheck,
  ShieldCheck,
  Sparkle,
  Stack,
  Train,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { InteractiveCommercialMap } from "@/components/map/InteractiveCommercialMap";
import {
  computeTrueOccupancyCost,
  type FloorUnit,
  type SpaceDocument,
} from "@/modules/catalog/finance";
import { getLeadPackPriceBdt } from "@/modules/monetization/bd-model";
import {
  DICT,
  formatArea,
  formatMoney,
  formatPriceWithUnit,
  formatStatusLabel,
  getAvatarTextColor,
} from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

export interface DetailedSpace {
  id: string;
  slug: string;
  ownerId: string;
  title: string;
  titleBn: string;
  summary: string;
  description: string;
  transactionType: string;
  category: string;
  city: string;
  zone: string;
  address: string;
  lat: number;
  lng: number;
  nearestMrtStation: string | null;
  mrtDistanceMeters: number | null;
  totalAreaSqft: number;
  availableAreaSqft: number;
  minDivisibleSqft: number | null;
  floorNumber: string;
  totalFloors: number;
  buildingGrade: string;
  powerLoadKva: number;
  generatorBackupPct: number;
  parkingSlots: number;
  approachRoadWidthFt: number;
  ceilingHeightFt: number;
  liftsCount: number;
  amenities: string[];
  floorUnits: FloorUnit[];
  heroImage: string;
  gallery: string[];
  priceAmountBdt: number;
  priceUnit: string;
  advanceMonths: number;
  salamiAmountBdt: number;
  serviceChargePerSqftBdt: number;
  annualEscalationPct: number;
  minLeaseMonths: number;
  negotiable: boolean;
  estimatedCapRatePct: number;
  zoningAuthority: string;
  fireNocVerified: boolean;
  difeCompliant: boolean;
  leedCertified: string | null;
  tradeLicenseEligible: boolean;
  verificationStatus: string;
  verificationNotes: string | null;
  boostTier: string;
  mandateType?: "OPEN" | "MANAGED_BROKERAGE" | "MANAGED_FLEX";
  ndaRequiredForDocs: boolean;
  documents: SpaceDocument[];
  viewsCount: number;
  inquiriesCount: number;
  status: string;
  contactUnlocked?: boolean;
  buyerDueDiligence?: {
    id: string;
    status: string;
    reportSummary: string | null;
    createdAt: string;
  } | null;
  owner: {
    id: string;
    name: string;
    companyName: string | null;
    role: string;
    phone: string;
    email?: string | null;
    nidVerified: boolean;
    avatarColor: string;
    subscriptionTier: string;
  } | null;
}

export function SpaceDetailClient({ space }: { space: DetailedSpace }) {
  const router = useRouter();
  const {
    user,
    refreshUser,
    locale,
    currency,
    areaUnit,
    setAreaUnit,
    savedIds,
    toggleSave,
    compareIds,
    toggleCompare,
    openCheckout,
    openAuthModal,
    platformSettings,
  } = useApp();

  const [activeImage, setActiveImage] = useState(space.heroImage);
  const availableUnits = space.floorUnits.filter((u) => u.status === "AVAILABLE");
  const [selectedUnitIdx, setSelectedUnitIdx] = useState<number>(0);

  const activeUnit = availableUnits[selectedUnitIdx] ?? null;
  const [requestedSqft, setRequestedSqft] = useState(
    activeUnit?.sqft ?? space.availableAreaSqft
  );
  const [customAdvance, setCustomAdvance] = useState(space.advanceMonths);
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [viewingDate, setViewingDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86_400_000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [viewingType, setViewingType] = useState<"IN_PERSON" | "VIRTUAL_360">("IN_PERSON");
  const [railTab, setRailTab] = useState<"loi" | "tour">("loi");
  const [openingDeal, setOpeningDeal] = useState(false);
  const [unlockingContact, setUnlockingContact] = useState(false);
  const [contactUnlocked, setContactUnlocked] = useState(Boolean(space.contactUnlocked));
  const [revealedPhone, setRevealedPhone] = useState(space.owner?.phone ?? "");
  const [revealedEmail, setRevealedEmail] = useState<string | null>(space.owner?.email ?? null);
  const [ddOrder, setDdOrder] = useState(space.buyerDueDiligence ?? null);
  const reduce = useReducedMotion();

  const usdRate = platformSettings.usd_exchange_rate;

  const fmtExact = useCallback(
    (n: number) => formatMoney(n, currency, locale, false, usdRate),
    [currency, locale, usdRate]
  );
  const fmtCompact = useCallback(
    (n: number) => formatMoney(n, currency, locale, true, usdRate),
    [currency, locale, usdRate]
  );

  const isOwner = user?.id === space.ownerId;
  const isSaved = savedIds.includes(space.id);
  const isCompared = compareIds.includes(space.id);

  const cost = useMemo(
    () =>
      computeTrueOccupancyCost({
        transactionType: space.transactionType,
        priceAmountBdt: space.priceAmountBdt,
        priceUnit: space.priceUnit,
        areaSqft: requestedSqft,
        advanceMonths: customAdvance,
        salamiAmountBdt: space.salamiAmountBdt,
        serviceChargePerSqftBdt: space.serviceChargePerSqftBdt,
        annualEscalationPct: space.annualEscalationPct,
        estimatedCapRatePct: space.estimatedCapRatePct,
        desksCount: activeUnit?.workstations,
      }),
    [space, requestedSqft, customAdvance, activeUnit]
  );

  async function executeStartDeal(
    withViewing: boolean,
    actorId: string
  ) {
    if (actorId === space.ownerId) {
      router.push("/dashboard");
      return;
    }

    setOpeningDeal(true);
    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceId: space.id,
          requestedSqft,
          selectedUnitLabel: activeUnit?.label ?? space.floorNumber,
          offeredPriceBdt:
            space.priceUnit === "PER_SQFT_MO" || space.priceUnit === "TOTAL"
              ? space.priceAmountBdt
              : activeUnit?.monthlyBdt || space.priceAmountBdt,
          offeredAdvanceMonths: customAdvance,
          viewingDate: withViewing ? viewingDate : undefined,
          viewingType: withViewing ? viewingType : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not open Deal Room.");
        return;
      }
      toast.success(`Deal Room ${data.deal.dealCode} created.`);
      router.push(`/deals/${data.deal.id}`);
    } catch {
      toast.error("Network error while opening Deal Room. Please retry.");
    } finally {
      setOpeningDeal(false);
    }
  }

  async function executeUnlockContact() {
    setUnlockingContact(true);
    try {
      const res = await fetch("/api/leads/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spaceId: space.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 402 || data.code === "INSUFFICIENT_CREDITS") {
        const packPrice = getLeadPackPriceBdt(
          "STARTER_5",
          platformSettings.lead_credit_price_bdt
        );
        toast.info("Top up 5 Verified Lead Credits via bKash/Nagad to reveal direct phone.");
        openCheckout({
          title: "Starter Lead Pack (5 Verified Credits)",
          description: `Instant bKash/Nagad top-up. Automatically reveals direct owner phone for ${space.title}.`,
          amountBdt: packPrice,
          paymentType: "LEAD_CREDIT_PACK",
          metadata: { leadPackId: "STARTER_5" },
          onSuccess: () => {
            void executeUnlockContact();
          },
        });
        return;
      }
      if (!res.ok) {
        toast.error(data.error || "Unable to unlock direct contact.");
        return;
      }
      setContactUnlocked(true);
      if (data.ownerContact?.phone) setRevealedPhone(data.ownerContact.phone);
      if (data.ownerContact?.email) setRevealedEmail(data.ownerContact.email);
      await refreshUser();
      toast.success(
        data.alreadyUnlocked
          ? "Direct contact ready."
          : `Direct contact unlocked (${data.leadCredits} credits remaining).`
      );
    } catch {
      toast.error("Network error while unlocking direct contact.");
    } finally {
      setUnlockingContact(false);
    }
  }

  async function handleUnlockContact() {
    if (!user) {
      openAuthModal({
        mode: "login",
        title: "Sign in to unlock direct landlord contact",
        description:
          "Verified members can unlock direct owner phone & email using 1 Lead Credit (pay-as-you-go via bKash/Nagad).",
        pendingAction: async () => {
          await executeUnlockContact();
        },
      });
      return;
    }
    await executeUnlockContact();
  }

  async function handleStartDeal(withViewing: boolean) {
    if (!user) {
      openAuthModal({
        mode: "login",
        title: withViewing ? "Sign in to schedule a viewing" : "Sign in to open a Deal Room",
        description:
          "Sign in or register to submit your Letter of Intent and unlock the property document vault immediately.",
        pendingAction: async (loggedInUser) => {
          await executeStartDeal(withViewing, loggedInUser.id);
        },
      });
      return;
    }
    await executeStartDeal(withViewing, user.id);
  }

  const displayTitle = (locale === "bn" ? space.titleBn : space.title).replace(/\s*—\s*/g, ", ");

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-24 pt-6 lg:pb-20">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Top Action Breadcrumb */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 no-print">
          <Link
            href="/explore"
            className="pressable inline-flex items-center gap-2 text-sm font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            <ArrowLeft size={16} />
            Back to Explorer
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAreaUnit(areaUnit === "SQFT" ? "KATHA" : "SQFT")}
              className="pressable rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--border-strong)]"
            >
              Unit: {areaUnit === "SQFT" ? "Sqft" : "Katha"}
            </button>
            <button
              type="button"
              aria-pressed={isCompared}
              onClick={() => toggleCompare(space.id)}
              className={cn(
                "pressable inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium",
                isCompared
                  ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]"
              )}
            >
              <Scales size={14} />
              {isCompared ? "In Compare" : "Compare"}
            </button>
            <button
              type="button"
              aria-pressed={isSaved}
              onClick={() => toggleSave(space.id)}
              className={cn(
                "pressable inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium",
                isSaved
                  ? "border-[var(--emerald)] bg-[var(--emerald)] text-[var(--emerald-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]"
              )}
            >
              <BookmarkSimple size={14} weight={isSaved ? "fill" : "regular"} />
              {isSaved ? "Shortlisted" : "Shortlist"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="pressable inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--fg)]"
            >
              <Printer size={14} />
              Print OM
            </button>
          </div>
        </div>

        {/* Architectural Gallery Hero */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg-subtle)] lg:col-span-9">
            <AnimatePresence mode="sync">
              <motion.img
                key={activeImage}
                src={activeImage}
                alt={displayTitle}
                initial={reduce ? false : { opacity: 0.45 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full object-cover"
              />
            </AnimatePresence>
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/94 px-3 py-1.5 text-xs font-medium text-[#111111] shadow-sm backdrop-blur-md">
                {DICT[locale].tx[space.transactionType as keyof typeof DICT.en.tx] ?? space.transactionType}
              </span>
              {space.verificationStatus === "VERIFIED" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0f6b50] px-3 py-1.5 text-xs font-medium text-white shadow-sm">
                  <SealCheck size={14} weight="fill" />
                  ShareYourSpace Verified
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 lg:col-span-3 lg:grid-cols-1">
            {space.gallery.slice(0, 3).map((img, i) => (
              <button
                key={`${img}-${i}`}
                type="button"
                onClick={() => setActiveImage(img)}
                className={cn(
                  "pressable relative aspect-[16/10] overflow-hidden rounded-[18px] border-2",
                  activeImage === img
                    ? "border-[var(--fg)]"
                    : "border-transparent opacity-80 [@media(hover:hover)]:hover:opacity-100"
                )}
              >
                <img src={img} alt={`View ${i + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Content & Sticky Execution Layout */}
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left 8 Columns: Underwriting Details */}
          <div className="space-y-8 lg:col-span-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)] sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={16} className="text-[var(--emerald)]" />
                  {space.address}
                </span>
                {space.nearestMrtStation && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--emerald-soft)] px-3 py-0.5 text-xs font-medium text-[var(--emerald)]">
                    <Train size={13} weight="bold" />
                    {space.nearestMrtStation} ({space.mrtDistanceMeters}m)
                  </span>
                )}
                {space.leedCertified && (
                  <span className="rounded-full bg-[var(--champagne-soft)] px-3 py-0.5 text-xs font-medium text-[var(--champagne)]">
                    {space.leedCertified}
                  </span>
                )}
                {space.mandateType === "MANAGED_BROKERAGE" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-0.5 text-xs font-medium text-[var(--fg)]">
                    <ShieldCheck size={13} weight="fill" className="text-[var(--emerald)]" />
                    Managed Corporate Mandate
                  </span>
                )}
                {space.mandateType === "MANAGED_FLEX" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--champagne-soft)] px-3 py-0.5 text-xs font-medium text-[var(--champagne)]">
                    <Sparkle size={13} weight="fill" />
                    Managed Flex Suite
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-4xl">
                {displayTitle}
              </h1>
              <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-[var(--fg-muted)]">
                {space.description}
              </p>
            </div>

            {/* Interactive Floor-Stack / Shared Suite Selector */}
            {space.floorUnits.length > 0 && (
              <section className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-xl font-medium text-[var(--fg)]">
                    <Stack size={20} className="text-[var(--emerald)]" />
                    Interactive Floorplate &amp; Divisible Units
                  </h2>
                  <span className="tabular text-xs font-medium text-[var(--fg-muted)]">
                    {formatArea(space.availableAreaSqft, areaUnit, locale)} currently available
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {space.floorUnits.map((unit, idx) => {
                    const isAvail = unit.status === "AVAILABLE";
                    const availIdx = availableUnits.findIndex((u) => u.label === unit.label);
                    const isSelected = isAvail && availIdx === selectedUnitIdx;
                    return (
                      <button
                        key={`${unit.label}-${idx}`}
                        type="button"
                        disabled={!isAvail}
                        onClick={() => {
                          if (!isAvail) return;
                          setSelectedUnitIdx(availIdx);
                          setRequestedSqft(unit.sqft);
                        }}
                        className={cn(
                          "pressable flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-left",
                          isSelected
                            ? "border-[var(--cta)] bg-[var(--bg-elevated)] ring-1 ring-[var(--cta)]"
                            : isAvail
                            ? "border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]"
                            : "cursor-not-allowed border-[var(--border)] bg-[var(--bg-subtle)]"
                        )}
                      >
                        <div>
                          <div className="text-sm font-semibold text-[var(--fg)]">{unit.label.replace(/\s*—\s*/g, ": ")}</div>
                          <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
                            {unit.tenantType
                              ? `Occupied: ${unit.tenantType}`
                              : unit.workstations
                              ? `Up to ${unit.workstations} workstations`
                              : "Ready for allocation"}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="tabular text-sm font-semibold text-[var(--fg)]">
                              {formatArea(unit.sqft, areaUnit, locale)}
                            </div>
                            {unit.monthlyBdt > 0 && (
                              <div className="tabular text-xs text-[var(--fg-muted)]">
                                {formatMoney(unit.monthlyBdt, currency, locale, true, usdRate)}/mo
                              </div>
                            )}
                          </div>
                          <span
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-medium",
                              isSelected
                                ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                                : isAvail
                                ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                                : "bg-[var(--bg-card)] text-[var(--fg-muted)]"
                            )}
                          >
                            {formatStatusLabel(unit.status)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Hard Infrastructure & Bangladesh Compliance Grid */}
            <section>
              <h2 className="text-xl font-medium text-[var(--fg)]">
                Infrastructure, Power &amp; Regulatory Audit
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                    <BuildingOffice size={15} />
                    Building Grade &amp; Floor
                  </div>
                  <div className="tabular mt-1.5 text-base font-semibold text-[var(--fg)]">
                    Grade {space.buildingGrade} &bull; {space.floorNumber}
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                    <Lightning size={15} className="text-[var(--champagne)]" />
                    Substation &amp; Backup
                  </div>
                  <div className="tabular mt-1.5 text-base font-semibold text-[var(--fg)]">
                    {space.powerLoadKva} KVA ({space.generatorBackupPct}% Gen)
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                    <RoadHorizon size={15} />
                    Approach Road &amp; Ceiling
                  </div>
                  <div className="tabular mt-1.5 text-base font-semibold text-[var(--fg)]">
                    {space.approachRoadWidthFt}ft Road &bull; {space.ceilingHeightFt}ft Clear
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                    <Car size={15} />
                    Parking &amp; Lifts
                  </div>
                  <div className="tabular mt-1.5 text-base font-semibold text-[var(--fg)]">
                    {space.parkingSlots} Bays &bull; {space.liftsCount} Lifts
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                    <SealCheck size={15} className="text-[var(--emerald)]" />
                    Zoning Authority
                  </div>
                  <div className="mt-1.5 text-base font-semibold text-[var(--fg)]">
                    {space.zoningAuthority} {space.tradeLicenseEligible ? "(Trade Lic OK)" : ""}
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                    <FireExtinguisher size={15} className="text-[var(--emerald)]" />
                    Fire &amp; DIFE Status
                  </div>
                  <div className="mt-1.5 text-base font-semibold text-[var(--fg)]">
                    {space.fireNocVerified ? "Fire NOC Verified" : "Pending NOC"}
                    {space.difeCompliant ? " + DIFE" : ""}
                  </div>
                </div>
              </div>

              {space.verificationNotes && (
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] p-4 text-sm text-[var(--fg)]">
                  <SealCheck size={19} weight="fill" className="mt-0.5 shrink-0 text-[var(--emerald)]" />
                  <span>{space.verificationNotes}</span>
                </div>
              )}

              {space.amenities.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {space.amenities.map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--fg)]"
                    >
                      <CheckCircle size={14} weight="fill" className="text-[var(--emerald)]" />
                      {a}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* True Bangladesh Occupancy Cost & Investment Yield Calculator */}
            <section className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-medium text-[var(--fg)]">
                    {cost.isAcquisition
                      ? "Acquisition Cashflow & Yield Underwriting"
                      : "True Bangladesh Occupancy Cost Calculator"}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--fg-muted)]">
                    Model exact Advance, Salami, Service Charge, and Escalation before submitting an LOI.
                  </p>
                </div>
                {!cost.isAcquisition && (
                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor="adv-months" className="text-[var(--fg-muted)]">
                      Advance Months:
                    </label>
                    <input
                      id="adv-months"
                      type="number"
                      min={0}
                      max={24}
                      value={customAdvance}
                      onChange={(e) => setCustomAdvance(Math.max(0, Number(e.target.value)))}
                      className="tabular w-16 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-center font-semibold text-[var(--fg)]"
                    />
                  </div>
                )}
              </div>

              {cost.isAcquisition ? (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                    <div className="text-xs text-[var(--fg-muted)]">Purchase + Est. 11% Deed Reg.</div>
                    <div className="tabular mt-1 text-xl font-bold text-[var(--fg)]">
                      {formatMoney(cost.totalUpfrontCashBdt, currency, locale, true, usdRate)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                    <div className="text-xs text-[var(--fg-muted)]">Est. Annual Rental NOI</div>
                    <div className="tabular mt-1 text-xl font-bold text-[var(--emerald)]">
                      {formatMoney(cost.estimatedAnnualNoiBdt, currency, locale, true, usdRate)}/yr
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                    <div className="text-xs text-[var(--fg-muted)]">Cap Rate / Payback</div>
                    <div className="tabular mt-1 text-xl font-bold text-[var(--champagne)]">
                      {space.estimatedCapRatePct}% &bull; {cost.impliedPaybackYears} yrs
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                    <div className="text-xs text-[var(--fg-muted)]">Effective Monthly Total</div>
                    <div className="tabular mt-1 text-xl font-bold text-[var(--fg)]">
                      <AnimatedValue value={cost.monthlyTotalOutflowBdt} formatter={fmtExact} />
                    </div>
                    <div className="tabular mt-1 text-xs text-[var(--fg-subtle)]">
                      Includes {formatMoney(cost.monthlyServiceChargeBdt, currency, locale, true, usdRate)} service charge
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                    <div className="text-xs text-[var(--fg-muted)]">Day-1 Upfront Cash Outlay</div>
                    <div className="tabular mt-1 text-xl font-bold text-[var(--champagne)]">
                      <AnimatedValue value={cost.totalUpfrontCashBdt} formatter={fmtCompact} />
                    </div>
                    <div className="tabular mt-1 text-xs text-[var(--fg-subtle)]">
                      {customAdvance}m Advance + {formatMoney(cost.salamiBdt, currency, locale, true, usdRate)} Salami
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
                    <div className="text-xs text-[var(--fg-muted)]">3-Year Commitment (+{space.annualEscalationPct}%/yr)</div>
                    <div className="tabular mt-1 text-xl font-bold text-[var(--emerald)]">
                      <AnimatedValue value={cost.threeYearTotalCommitmentBdt} formatter={fmtCompact} />
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* NDA-Gated Legal & Compliance Document Vault + Buyer Due Diligence */}
            <section className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-xl font-medium text-[var(--fg)]">
                  <FileLock size={20} className="text-[var(--champagne)]" />
                  Legal &amp; Technical Document Vault
                </h2>
                {space.ndaRequiredForDocs && (
                  <span className="rounded-lg bg-[var(--champagne-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--champagne)]">
                    1-Click NDA Required in Deal Room
                  </span>
                )}
              </div>

              <div className="mt-4 divide-y divide-[var(--border)] rounded-2xl bg-[var(--bg-elevated)] px-4">
                {space.documents.map((doc) => (
                  <div
                    key={doc.name}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <FilePdf size={18} className="text-[var(--emerald)]" />
                      <span className="font-medium text-[var(--fg)]">{doc.name}</span>
                    </div>
                    <span className="tabular text-xs text-[var(--fg-muted)]">
                      {doc.type} &bull; {doc.size}
                    </span>
                  </div>
                ))}
              </div>

              {!isOwner && (
                <div
                  id="due-diligence"
                  className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[var(--fg)]">
                        Independent Legal &amp; RAJUK Due Diligence
                      </div>
                      <p className="mt-1 max-w-[58ch] text-xs leading-relaxed text-[var(--fg-muted)]">
                        48-hr buyer-side verification: RAJUK commercial permit, CS/RS/BS Khatian chain, Fire NOC validity &amp; laser carpet sqft check before paying advance or salami.
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-sm font-bold text-[var(--emerald)]">
                      {fmtExact(platformSettings.due_diligence_price_bdt)}
                    </span>
                  </div>
                  {ddOrder ? (
                    <div className="mt-3 rounded-xl border border-[var(--emerald)]/35 bg-[var(--emerald-soft)] p-3 text-xs">
                      <div className="font-semibold text-[var(--emerald)]">
                        Dossier Status: {formatStatusLabel(ddOrder.status)}
                      </div>
                      {ddOrder.reportSummary && (
                        <p className="mt-1 text-[var(--fg-muted)]">
                          {ddOrder.reportSummary}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openCheckout({
                          title: "Order Legal & RAJUK Due Diligence Dossier",
                          description: `Independent 48-hr RAJUK, Khatian & Fire NOC audit for ${space.title}.`,
                          amountBdt: platformSettings.due_diligence_price_bdt,
                          paymentType: "DUE_DILIGENCE_REPORT",
                          spaceId: space.id,
                          onSuccess: () => {
                            setDdOrder({
                              id: "ordered-now",
                              status: "ORDERED",
                              reportSummary:
                                "Order queued with ShareYourSpace Legal & Compliance Desk (48-hour SLA).",
                              createdAt: new Date().toISOString(),
                            });
                          },
                        })
                      }
                      className="btn-pill-secondary mt-3 px-4 py-2 text-xs"
                    >
                      <ShieldCheck size={14} weight="bold" className="text-[var(--emerald)]" />
                      Order Legal Due Diligence ({fmtExact(platformSettings.due_diligence_price_bdt)})
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Embedded 3D Location Context Map (scrollZoom disabled so page scrolls smoothly) */}
            <section className="overflow-hidden rounded-[24px] border border-[var(--border)] no-print">
              <div className="h-[340px] w-full">
                <InteractiveCommercialMap
                  spaces={[space]}
                  initialCenter={[space.lng, space.lat]}
                  initialZoom={14.5}
                  showCorridorControls={false}
                  allowScrollZoom={false}
                />
              </div>
            </section>
          </div>

          {/* Right 4 Columns: Compact Sticky Execution Card */}
          <aside className="lg:col-span-4 no-print">
            <div className="sticky top-[92px] space-y-4">
              <div className="rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="tabular text-3xl font-bold text-[var(--fg)]">
                    {formatPriceWithUnit(space.priceAmountBdt, space.priceUnit, currency, locale, usdRate)}
                  </div>
                  {space.negotiable && (
                    <span className="rounded-lg bg-[var(--emerald-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--emerald)]">
                      Negotiable
                    </span>
                  )}
                </div>

                <div className="mt-1 text-xs text-[var(--fg-muted)]">
                  Selected: {activeUnit?.label || space.floorNumber} ({formatArea(requestedSqft, areaUnit, locale)})
                </div>

                {/* Owner Profile & Anti-Bypass Contact Masking */}
                {space.owner && (
                  <div className="mt-5 space-y-3 border-y border-[var(--border)] py-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold"
                        style={{
                          backgroundColor: space.owner.avatarColor,
                          color: getAvatarTextColor(space.owner.avatarColor),
                        }}
                      >
                        {space.owner.name.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--fg)]">
                          <span className="truncate">{space.owner.name}</span>
                          {space.owner.nidVerified && (
                            <SealCheck size={15} weight="fill" className="shrink-0 text-[var(--emerald)]" />
                          )}
                        </div>
                        <div className="truncate text-xs text-[var(--fg-muted)]">
                          {space.owner.companyName || space.owner.role}
                        </div>
                      </div>
                    </div>

                    {!isOwner && (
                      <div className="rounded-2xl bg-[var(--bg-elevated)] p-3">
                        <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[var(--fg-muted)]">
                              {contactUnlocked
                                ? "Verified Direct Contact"
                                : `Protected Owner Line (${user ? `${user.leadCredits} credits` : "1 credit"})`}
                            </div>
                            <div className="tabular mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]">
                              <Phone size={13} className="shrink-0 text-[var(--emerald)]" />
                              <span className="truncate">{revealedPhone}</span>
                            </div>
                            {contactUnlocked && revealedEmail && (
                              <div className="mt-0.5 truncate text-xs text-[var(--fg-muted)]">
                                {revealedEmail}
                              </div>
                            )}
                          </div>
                          {!contactUnlocked ? (
                            <button
                              type="button"
                              disabled={unlockingContact}
                              onClick={handleUnlockContact}
                              className="btn-pill-secondary shrink-0 px-3 py-1.5 text-xs disabled:opacity-60"
                            >
                              <LockKey size={13} weight="bold" />
                              {unlockingContact ? "Unlocking..." : "Unlock (1 Credit)"}
                            </button>
                          ) : (
                            <span className="shrink-0 rounded-full bg-[var(--emerald-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--emerald)]">
                              Unlocked
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {isOwner ? (
                  <div className="mt-5 space-y-3">
                    <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg-muted)]">
                      You own this listing. Boost visibility across 3D map pins or request a physical compliance audit.
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openCheckout({
                          title: "Upgrade to Signature Corridor Spotlight",
                          description: `30-day top corridor placement & champagne map pin for ${space.title}.`,
                          amountBdt: platformSettings.signature_boost_price_bdt,
                          paymentType: "LISTING_BOOST",
                          spaceId: space.id,
                          metadata: { boostTier: "SIGNATURE" },
                          onSuccess: () => router.refresh(),
                        })
                      }
                      className="btn-pill-primary w-full py-3 text-sm"
                    >
                      <Sparkle size={16} weight="fill" />
                      Boost Listing ({fmtExact(platformSettings.signature_boost_price_bdt)})
                    </button>
                    {space.verificationStatus !== "VERIFIED" && (
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            title: "Order ShareYourSpace Verified Audit",
                            description: `Physical sqft audit, RAJUK zoning check & Fire NOC verification for ${space.title}.`,
                            amountBdt: platformSettings.verification_audit_price_bdt,
                            paymentType: "VERIFICATION_AUDIT",
                            spaceId: space.id,
                            onSuccess: () => router.refresh(),
                          })
                        }
                        className="btn-pill-secondary w-full py-3 text-sm"
                      >
                        <SealCheck size={16} className="text-[var(--emerald)]" />
                        Order RAJUK &amp; Fire Audit ({fmtExact(platformSettings.verification_audit_price_bdt)})
                      </button>
                    )}
                    <Link
                      href="/dashboard"
                      className="pressable block w-full rounded-full border border-[var(--border)] py-2.5 text-center text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    >
                      Manage Deals in Seller Dashboard
                    </Link>
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    {/* Two-Tab Execution Toggle (Submit LOI vs Book Site Tour) */}
                    <div
                      role="tablist"
                      aria-label="Inquiry mode"
                      className="flex rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] p-1"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={railTab === "loi"}
                        onClick={() => setRailTab("loi")}
                        className={cn(
                          "pressable flex-1 rounded-full py-1.5 text-xs font-medium",
                          railTab === "loi"
                            ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                            : "text-[var(--fg-muted)]"
                        )}
                      >
                        Submit LOI
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={railTab === "tour"}
                        onClick={() => setRailTab("tour")}
                        className={cn(
                          "pressable flex-1 rounded-full py-1.5 text-xs font-medium",
                          railTab === "tour"
                            ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                            : "text-[var(--fg-muted)]"
                        )}
                      >
                        Book Site Tour
                      </button>
                    </div>

                    {railTab === "loi" ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs">
                          <span className="text-[var(--fg-muted)]">Modeled Advance</span>
                          <span className="tabular font-semibold text-[var(--fg)]">
                            {customAdvance} months &bull; {formatArea(requestedSqft, areaUnit, locale)}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={openingDeal}
                          onClick={() => handleStartDeal(false)}
                          className="btn-pill-primary w-full py-3.5 text-sm disabled:opacity-60"
                        >
                          <Handshake size={17} weight="bold" />
                          <span>
                            {openingDeal
                              ? "Opening Deal Room..."
                              : space.transactionType === "SHARE"
                              ? "Reserve Suite / Open Deal Room"
                              : "Open Deal Room & Submit LOI"}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label htmlFor="tour-date" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                              Tour Date
                            </label>
                            <input
                              id="tour-date"
                              type="date"
                              min={todayIso}
                              value={viewingDate}
                              onChange={(e) => setViewingDate(e.target.value)}
                              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs text-[var(--fg)]"
                            />
                          </div>
                          <div>
                            <label htmlFor="tour-type" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                              Tour Mode
                            </label>
                            <select
                              id="tour-type"
                              value={viewingType}
                              onChange={(e) => setViewingType(e.target.value as "IN_PERSON" | "VIRTUAL_360")}
                              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs text-[var(--fg)]"
                            >
                              <option value="IN_PERSON">On-Site Visit</option>
                              <option value="VIRTUAL_360">Virtual 360</option>
                            </select>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={openingDeal}
                          onClick={() => handleStartDeal(true)}
                          className="btn-pill-primary w-full py-3.5 text-sm disabled:opacity-60"
                        >
                          <CalendarCheck size={16} weight="bold" />
                          <span>{openingDeal ? "Scheduling..." : "Schedule Verified Site Tour"}</span>
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                      <a
                        href="#due-diligence"
                        className="font-medium text-[var(--emerald)] underline-offset-4 hover:underline"
                      >
                        48-hr Legal &amp; RAJUK Dossier ({fmtExact(platformSettings.due_diligence_price_bdt)})
                      </a>
                    </div>

                    <p className="text-center text-xs leading-relaxed text-[var(--fg-muted)]">
                      {space.mandateType === "MANAGED_BROKERAGE"
                        ? "Managed Corporate Mandate: Mushak-6.3 VAT-compliant brokerage dossier included. Zero upfront fee to inspect."
                        : "Zero upfront buyer fee to sign NDA or submit an LOI."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Price & Primary CTA Bar */}
      {!isOwner && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--bg-elevated)]/95 px-4 py-3 backdrop-blur-md lg:hidden no-print">
          <div className="min-w-0">
            <div className="tabular truncate text-base font-bold text-[var(--fg)]">
              {formatPriceWithUnit(space.priceAmountBdt, space.priceUnit, currency, locale, usdRate)}
            </div>
            <div className="truncate text-xs text-[var(--fg-muted)]">
              {formatArea(requestedSqft, areaUnit, locale)}
            </div>
          </div>
          <button
            type="button"
            disabled={openingDeal}
            onClick={() => handleStartDeal(false)}
            className="btn-pill-primary shrink-0 px-4 py-2.5 text-xs font-medium disabled:opacity-60"
          >
            <Handshake size={15} weight="bold" />
            <span>{space.transactionType === "SHARE" ? "Reserve Suite" : "Open Deal Room"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
