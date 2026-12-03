"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowCounterClockwise,
  ArrowRight,
  BookmarkSimple,
  Buildings,
  Handshake,
  IdentificationCard,
  Plus,
  Receipt,
  SealCheck,
  ShieldCheck,
  SignOut,
  Sparkle,
  WarningCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import type { PublicUser } from "@/modules/auth/session";
import {
  formatMoney,
  formatPaymentMethod,
  formatPaymentType,
  formatPriceWithUnit,
  formatStatusLabel,
} from "@/modules/i18n/format";
import { cn, formatShortDate } from "@/lib/utils";
import type { SpaceCardItem } from "@/components/spaces/SpaceCard";

export interface DashboardDealSummary {
  id: string;
  dealCode: string;
  stage: string;
  requestedSqft: number;
  selectedUnitLabel: string | null;
  offeredPriceBdt: number;
  updatedAt: string;
  space: {
    title: string;
    zone: string;
    city: string;
    heroImage: string;
    slug: string;
  } | null;
  buyer: { name: string; companyName: string | null } | null;
  seller: { name: string; companyName: string | null } | null;
}

export interface DashboardPaymentItem {
  id: string;
  referenceCode: string;
  paymentType: string;
  method: string;
  amountBdt: number;
  status: string;
  description: string;
  createdAt: string;
}

export interface DashboardDueDiligenceItem {
  id: string;
  spaceTitle: string;
  spaceSlug: string;
  status: string;
  amountBdt: number;
  reportSummary: string | null;
  createdAt: string;
}

export interface DashboardReferralItem {
  id: string;
  serviceType: string;
  estimatedBudgetBdt: number;
  status: string;
  notes: string | null;
  createdAt: string;
}

type DashboardTab = "deals" | "listings" | "saved" | "payments";

interface DashboardClientProps {
  initialUser: PublicUser;
  initialDeals: DashboardDealSummary[];
  initialSpaces: SpaceCardItem[];
  initialSaved: SpaceCardItem[];
  initialPayments: DashboardPaymentItem[];
  initialDossiers?: DashboardDueDiligenceItem[];
  initialReferrals?: DashboardReferralItem[];
}

export function DashboardClient({
  initialUser,
  initialDeals,
  initialSpaces,
  initialSaved,
  initialPayments,
  initialDossiers = [],
  initialReferrals = [],
}: DashboardClientProps) {
  const {
    user: ctxUser,
    authLoading,
    currency,
    locale,
    openCheckout,
    openAuthModal,
    platformSettings,
    logout,
  } = useApp();

  const user = ctxUser ?? initialUser;
  const usdRate = platformSettings.usd_exchange_rate;
  const userSelectedTabRef = useRef(false);

  const [tab, setTab] = useState<DashboardTab>(() => {
    if (initialUser.role === "SELLER") return "listings";
    if (
      initialUser.role === "BUYER" &&
      initialDeals.length === 0 &&
      initialSaved.length > 0
    ) {
      return "saved";
    }
    return "deals";
  });

  const [deals, setDeals] = useState<DashboardDealSummary[]>(initialDeals);
  const [mySpaces, setMySpaces] = useState<SpaceCardItem[]>(initialSpaces);
  const [savedList, setSavedList] = useState<SpaceCardItem[]>(initialSaved);
  const [payments, setPayments] = useState<DashboardPaymentItem[]>(initialPayments);
  const [loading, setLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && ctxUser === null) {
      const target = `${window.location.pathname}${window.location.search}`;
      window.location.replace(`/auth?next=${encodeURIComponent(target)}`);
    }
  }, [authLoading, ctxUser]);

  const loadAll = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setDashboardError(null);
    try {
      const [dRes, sRes, svRes, pRes] = await Promise.all([
        fetch("/api/deals", { cache: "no-store" }),
        fetch(`/api/spaces?ownerId=${user.id}&includeAll=true`, {
          cache: "no-store",
        }),
        fetch("/api/saved", { cache: "no-store" }),
        fetch("/api/payments", { cache: "no-store" }),
      ]);

      if (!dRes.ok || !sRes.ok || !svRes.ok || !pRes.ok) {
        const failed = [dRes, sRes, svRes, pRes].find((r) => !r.ok);
        const errBody = failed ? await failed.json().catch(() => ({})) : {};
        throw new Error(
          errBody.error || "Unable to load all dashboard workspace feeds."
        );
      }

      const [dJson, sJson, svJson, pJson] = await Promise.all([
        dRes.json(),
        sRes.json(),
        svRes.json(),
        pRes.json(),
      ]);
      const loadedDeals = dJson.deals || [];
      const loadedSaved = svJson.saved || [];
      setDeals(loadedDeals);
      setMySpaces(sJson.spaces || []);
      setSavedList(loadedSaved);
      setPayments(pJson.payments || []);
      if (
        !userSelectedTabRef.current &&
        user.role === "BUYER" &&
        loadedDeals.length === 0 &&
        loadedSaved.length > 0
      ) {
        setTab("saved");
      }
    } catch (err) {
      setDashboardError(
        err instanceof Error
          ? err.message
          : "Network error while loading your dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  async function updateListingStatus(spaceId: string, status: string) {
    try {
      const res = await fetch(`/api/spaces/${spaceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update space status.");
        return;
      }
      toast.success(`Space status updated to ${formatStatusLabel(status)}.`);
      await loadAll();
    } catch {
      toast.error("Network error while updating listing status.");
    }
  }

  const totalPaymentsBdt = useMemo(
    () => payments.reduce((a, p) => a + p.amountBdt, 0),
    [payments]
  );

  const verifiedListingsCount = useMemo(
    () => mySpaces.filter((s) => s.verificationStatus === "VERIFIED").length,
    [mySpaces]
  );

  const kpiCards = useMemo(() => {
    const settledStr = formatMoney(totalPaymentsBdt, currency, locale, true, usdRate);
    if (user.role === "SELLER") {
      return [
        {
          label: "Published Spaces",
          value: String(mySpaces.length),
          tone: "text-[var(--emerald)]",
        },
        {
          label: "Active Deal Rooms",
          value: String(deals.length),
          tone: "text-[var(--fg)]",
        },
        {
          label: "Verified Assets",
          value: String(verifiedListingsCount),
          tone: "text-[var(--emerald)]",
        },
        {
          label: "Settled Volume",
          value: settledStr,
          tone: "text-[var(--champagne)]",
        },
      ];
    }
    if (user.role === "BROKER") {
      return [
        {
          label: "Client Deal Rooms",
          value: String(deals.length),
          tone: "text-[var(--fg)]",
        },
        {
          label: "Managed Listings",
          value: String(mySpaces.length),
          tone: "text-[var(--emerald)]",
        },
        {
          label: "Brokerage Plan",
          value: formatStatusLabel(user.subscriptionTier),
          tone: "text-[var(--fg)]",
          compact: true,
        },
        {
          label: "Settled Volume",
          value: settledStr,
          tone: "text-[var(--champagne)]",
        },
      ];
    }
    if (user.role === "ADMIN") {
      return [
        {
          label: "Active Deal Rooms",
          value: String(deals.length),
          tone: "text-[var(--fg)]",
        },
        {
          label: "Own Listings",
          value: String(mySpaces.length),
          tone: "text-[var(--emerald)]",
        },
        {
          label: "Saved Shortlist",
          value: String(savedList.length),
          tone: "text-[var(--fg)]",
        },
        {
          label: "Settled Transactions",
          value: settledStr,
          tone: "text-[var(--champagne)]",
        },
      ];
    }
    return [
      {
        label: "Active Deal Rooms",
        value: String(deals.length),
        tone: "text-[var(--fg)]",
      },
      {
        label: "Shortlisted Spaces",
        value: String(savedList.length),
        tone: "text-[var(--emerald)]",
      },
      {
        label: "Escrow & Booking Spend",
        value: settledStr,
        tone: "text-[var(--champagne)]",
      },
      {
        label: "Account KYC Status",
        value: formatStatusLabel(user.kycStatus || "UNSUBMITTED"),
        tone:
          user.kycStatus === "VERIFIED"
            ? "text-[var(--emerald)]"
            : "text-[var(--fg)]",
        compact: true,
      },
    ];
  }, [
    user,
    deals.length,
    mySpaces.length,
    savedList.length,
    verifiedListingsCount,
    totalPaymentsBdt,
    currency,
    locale,
    usdRate,
  ]);

  const orderedTabs = useMemo(() => {
    const map: Record<
      DashboardTab,
      {
        id: DashboardTab;
        label: string;
        icon: React.ComponentType<{ size?: number }>;
      }
    > = {
      deals: {
        id: "deals",
        label: `Deal Rooms (${deals.length})`,
        icon: Handshake,
      },
      listings: {
        id: "listings",
        label: `My Listings (${mySpaces.length})`,
        icon: Buildings,
      },
      saved: {
        id: "saved",
        label: `Shortlist (${savedList.length})`,
        icon: BookmarkSimple,
      },
      payments: {
        id: "payments",
        label: `Payments & Escrow (${payments.length})`,
        icon: Receipt,
      },
    };
    if (user.role === "SELLER") {
      return [map.listings, map.deals, map.payments, map.saved];
    }
    if (user.role === "BROKER") {
      return [map.deals, map.listings, map.payments, map.saved];
    }
    return [map.deals, map.saved, map.payments, map.listings];
  }, [
    user.role,
    deals.length,
    mySpaces.length,
    savedList.length,
    payments.length,
  ]);

  if (!authLoading && ctxUser === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)]">
          Sign in to your Command Dashboard
        </h1>
        <p className="mt-3 text-sm text-[var(--fg-muted)]">
          Manage your active commercial Deal Rooms, listed properties, boosts,
          and escrow receipts.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/auth?next=/dashboard"
            className="btn-pill-primary px-6 py-3 text-sm"
          >
            Sign In or Create Account
          </Link>
          <button
            type="button"
            onClick={() =>
              openAuthModal({
                mode: "login",
                reason: "Sign in to open your workspace dashboard.",
                redirectTo: "/dashboard",
              })
            }
            className="btn-pill-secondary px-6 py-3 text-sm"
          >
            Quick Modal Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Top Greeting & Role Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-normal tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
                {user.name}
              </h1>
              <span className="rounded-full bg-[var(--emerald-soft)] px-3 py-0.5 text-xs font-medium text-[var(--emerald)]">
                {user.role}
              </span>
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-0.5 text-xs font-medium text-[var(--fg)]">
                {user.subscriptionTier.replace(/_/g, " ")}
              </span>
              <Link
                href="/pricing#lead-packs"
                className="tabular rounded-full border border-[var(--emerald)]/35 bg-[var(--emerald-soft)] px-3 py-0.5 text-xs font-semibold text-[var(--emerald)] hover:opacity-90"
              >
                {user.leadCredits} Lead Credits
              </Link>
            </div>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">
              {user.companyName || "ShareYourSpace Member"} &bull; {user.phone}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="btn-pill-secondary px-4 py-2 text-xs"
              >
                <ShieldCheck size={15} weight="fill" />
                Admin Operations Console
              </Link>
            )}
            <Link
              href="/profile"
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              <IdentificationCard size={15} weight="duotone" />
              Profile &amp; KYC
            </Link>
            {user.role === "BUYER" ? (
              <Link
                href="/explore"
                className="btn-pill-primary px-5 py-2 text-xs"
              >
                Explore Verified Spaces
                <ArrowRight size={14} weight="bold" />
              </Link>
            ) : (
              <Link href="/list" className="btn-pill-primary px-5 py-2 text-xs">
                <Plus size={15} weight="bold" />
                List New Space
              </Link>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                window.location.assign("/");
              }}
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              <SignOut size={14} weight="bold" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Account Onboarding & KYC Status Banner */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {user.role !== "ADMIN" && !user.onboardingCompleted && (
              <Link
                href="/onboarding?next=/dashboard"
                className="btn-pill-primary px-3.5 py-1.5 text-xs"
              >
                Finish role onboarding
                <ArrowRight size={13} weight="bold" />
              </Link>
            )}

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold",
                user.kycStatus === "VERIFIED"
                  ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                  : user.kycStatus === "PENDING"
                    ? "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                    : user.kycStatus === "REJECTED"
                      ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                      : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
              )}
            >
              {user.kycStatus === "VERIFIED" && (
                <SealCheck size={14} weight="fill" />
              )}
              KYC: {user.kycStatus}
            </span>

            <span className="text-[var(--fg-muted)]">
              {user.kycStatus === "VERIFIED"
                ? "Identity verified for NDA and escrow workflows."
                : user.kycStatus === "PENDING"
                  ? "KYC credentials are pending compliance review."
                  : user.kycStatus === "REJECTED"
                    ? user.kycNotes || "KYC requires updated identity documents."
                    : "Submit NID or Trade License to fast-track deal room approvals."}
            </span>
          </div>

          <Link
            href="/profile#kyc"
            className="btn-pill-secondary px-4 py-1.5 text-xs"
          >
            {user.kycStatus === "VERIFIED"
              ? "View Verification"
              : user.kycStatus === "REJECTED"
                ? "Resubmit KYC"
                : user.kycStatus === "PENDING"
                  ? "Review KYC Submission"
                  : "Submit KYC"}
          </Link>
        </div>

        {/* Error & Retry Banner */}
        {dashboardError && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]"
          >
            <span className="flex items-center gap-2">
              <WarningCircle size={18} />
              {dashboardError}
            </span>
            <button
              type="button"
              onClick={loadAll}
              className="btn-pill-secondary px-4 py-1.5 text-xs"
            >
              <ArrowCounterClockwise size={14} />
              Retry
            </button>
          </div>
        )}

        {/* Role-Tailored Metrics Strip */}
        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5"
            >
              <div className="text-xs text-[var(--fg-muted)]">{kpi.label}</div>
              <div
                className={cn(
                  "tabular mt-1.5 font-semibold",
                  kpi.compact ? "text-xl sm:text-2xl" : "text-3xl",
                  kpi.tone
                )}
              >
                {kpi.value}
              </div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Dashboard sections"
          className="mt-8 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3"
        >
          {orderedTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  userSelectedTabRef.current = true;
                  setTab(item.id);
                }}
                className={cn(
                  "pressable inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  tab === item.id
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                )}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="mt-6">
          {loading ? (
            <div className="h-60 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
          ) : tab === "deals" ? (
            deals.length === 0 ? (
              <div className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-12 text-center">
                <p className="text-sm text-[var(--fg-muted)]">
                  No active Deal Rooms yet.
                </p>
                <Link
                  href="/explore"
                  className="btn-pill-primary mt-4 inline-flex px-5 py-2.5 text-xs"
                >
                  Explore Verified Spaces
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {deals.map((d) => (
                  <Link
                    key={d.id}
                    href={`/deals/${d.id}`}
                    className="hover-lift flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-4 sm:p-5"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      {d.space && (
                        <img
                          src={d.space.heroImage}
                          alt={d.space.title}
                          className="h-16 w-24 shrink-0 rounded-2xl object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular text-xs font-bold text-[var(--emerald)]">
                            {d.dealCode}
                          </span>
                          <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--fg)]">
                            {formatStatusLabel(d.stage)}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-base font-semibold text-[var(--fg)]">
                          {d.space?.title.replace(/\s*—\s*/g, ", ")}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
                          {d.selectedUnitLabel} &bull; Buyer: {d.buyer?.name}{" "}
                          &bull; Seller: {d.seller?.name}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="tabular text-sm font-bold text-[var(--fg)]">
                          {formatMoney(d.offeredPriceBdt, currency, locale, true, usdRate)}
                        </div>
                        <div className="tabular text-xs text-[var(--fg-subtle)]">
                          Updated {formatShortDate(d.updatedAt)}
                        </div>
                      </div>
                      <ArrowRight size={18} className="text-[var(--emerald)]" />
                    </div>
                  </Link>
                ))}
              </div>
            )
          ) : tab === "listings" ? (
            mySpaces.length === 0 ? (
              <div className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-12 text-center">
                <p className="text-sm text-[var(--fg-muted)]">
                  You have not published any spaces yet.
                </p>
                <Link
                  href="/list"
                  className="btn-pill-primary mt-4 inline-flex px-5 py-2.5 text-xs"
                >
                  Launch 3-Minute Listing Wizard
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {mySpaces.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-4 sm:p-5"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <img
                        src={sp.heroImage}
                        alt={sp.title}
                        className="h-16 w-24 shrink-0 rounded-2xl object-cover"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/spaces/${sp.slug}`}
                          className="block truncate text-base font-semibold text-[var(--fg)] hover:text-[var(--emerald)]"
                        >
                          {sp.title.replace(/\s*—\s*/g, ", ")}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                          <span>
                            {sp.zone}, {sp.city}
                          </span>
                          <span className="tabular font-semibold text-[var(--fg)]">
                            {formatPriceWithUnit(
                              sp.priceAmountBdt,
                              sp.priceUnit,
                              currency,
                              locale,
                              usdRate
                            )}
                          </span>
                          <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold">
                            {formatStatusLabel(sp.boostTier)}
                          </span>
                          <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--emerald)]">
                            {formatStatusLabel(sp.verificationStatus)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Listing status"
                        value={sp.status}
                        onChange={(e) =>
                          updateListingStatus(sp.id, e.target.value)
                        }
                        className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)]"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="UNDER_OFFER">UNDER OFFER</option>
                        <option value="LEASED">LEASED</option>
                        <option value="SOLD">SOLD</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            title: "Boost to Signature Spotlight",
                            description: `30-day Featured Spotlight on ${sp.title}`,
                            amountBdt:
                              platformSettings.signature_boost_price_bdt,
                            paymentType: "LISTING_BOOST",
                            spaceId: sp.id,
                            metadata: { boostTier: "SIGNATURE" },
                            onSuccess: loadAll,
                          })
                        }
                        className="btn-pill-secondary px-3.5 py-1.5 text-xs"
                      >
                        <Sparkle size={14} weight="fill" />
                        Boost
                      </button>

                      {sp.verificationStatus === "UNVERIFIED" && (
                        <button
                          type="button"
                          onClick={() =>
                            openCheckout({
                              title: "Order SYS Verification Audit",
                              description: `RAJUK & Fire physical audit for ${sp.title}`,
                              amountBdt:
                                platformSettings.verification_audit_price_bdt,
                              paymentType: "VERIFICATION_AUDIT",
                              spaceId: sp.id,
                              onSuccess: loadAll,
                            })
                          }
                          className="btn-pill-primary px-3.5 py-1.5 text-xs"
                        >
                          <SealCheck size={14} weight="bold" />
                          Verify
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : tab === "saved" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedList.map((sp) => (
                <Link
                  key={sp.id}
                  href={`/spaces/${sp.slug}`}
                  className="hover-lift overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]"
                >
                  <img
                    src={sp.heroImage}
                    alt={sp.title}
                    className="aspect-[16/10] w-full object-cover"
                  />
                  <div className="p-4">
                    <div className="text-xs text-[var(--emerald)]">
                      {sp.zone}, {sp.city}
                    </div>
                    <div className="mt-1 line-clamp-2 text-sm font-semibold text-[var(--fg)]">
                      {sp.title.replace(/\s*—\s*/g, ", ")}
                    </div>
                    <div className="tabular mt-2 text-sm font-bold text-[var(--fg)]">
                      {formatPriceWithUnit(
                        sp.priceAmountBdt,
                        sp.priceUnit,
                        currency,
                        locale,
                        usdRate
                      )}
                    </div>
                  </div>
                </Link>
              ))}
              {savedList.length === 0 && (
                <div className="col-span-full rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-12 text-center text-sm text-[var(--fg-muted)]">
                  No shortlisted spaces yet. Click the bookmark icon on any
                  listing to save it here.
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--fg-muted)]">
                  <tr>
                    <th className="p-4">Reference</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Channel</th>
                    <th className="p-4">Description</th>
                    <th className="p-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="tabular p-4 font-semibold text-[var(--emerald)]">
                        {p.referenceCode}
                      </td>
                      <td className="p-4 text-xs font-semibold text-[var(--fg)]">
                        {formatPaymentType(p.paymentType)}
                      </td>
                      <td className="p-4 text-xs text-[var(--fg-muted)]">
                        {formatPaymentMethod(p.method)}
                      </td>
                      <td className="p-4 text-xs text-[var(--fg-muted)]">
                        {p.description}
                      </td>
                      <td className="tabular p-4 text-right font-bold text-[var(--fg)]">
                        {formatMoney(p.amountBdt, currency, locale, false, usdRate)}
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-8 text-center text-sm text-[var(--fg-muted)]"
                      >
                        No transactions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {(initialDossiers.length > 0 || initialReferrals.length > 0) && (
                <div className="grid grid-cols-1 gap-4 border-t border-[var(--border)] p-5 lg:grid-cols-2">
                  {initialDossiers.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[var(--fg)]">
                        Legal &amp; RAJUK Due Diligence Dossiers ({initialDossiers.length})
                      </div>
                      {initialDossiers.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={d.spaceSlug ? `/spaces/${d.spaceSlug}` : "/explore"}
                              className="font-semibold text-[var(--fg)] hover:underline"
                            >
                              {d.spaceTitle}
                            </Link>
                            <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--emerald)]">
                              {formatStatusLabel(d.status)}
                            </span>
                          </div>
                          {d.reportSummary && (
                            <p className="mt-1 text-[var(--fg-muted)]">{d.reportSummary}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {initialReferrals.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[var(--fg)]">
                        Fit-Out &amp; Compliance Partner Requests ({initialReferrals.length})
                      </div>
                      {initialReferrals.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--fg)]">
                              {formatStatusLabel(r.serviceType)}
                            </span>
                            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--fg)]">
                              {formatStatusLabel(r.status)}
                            </span>
                          </div>
                          <div className="tabular mt-1 text-[var(--fg-muted)]">
                            Est. Budget: {formatMoney(r.estimatedBudgetBdt, currency, locale, true, usdRate)}
                          </div>
                          {r.notes && (
                            <p className="mt-0.5 text-[var(--fg-subtle)]">{r.notes}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
