"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Buildings,
  CurrencyCircleDollar,
  Handshake,
  ShieldCheck,
  Sliders,
  Users,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";
import { InventoryAuditsTab } from "@/components/admin/InventoryAuditsTab";
import { UsersKycTab } from "@/components/admin/UsersKycTab";
import { DealsEscrowTab } from "@/components/admin/DealsEscrowTab";
import { RevenuePayoutsTab } from "@/components/admin/RevenuePayoutsTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import type { AdminOverviewData } from "@/components/admin/types";

type AdminTab = "audits" | "users" | "deals" | "revenue" | "settings";

export default function AdminCommandCenterPage() {
  const {
    user,
    authLoading,
    currency,
    locale,
    platformSettings,
    refreshPublicSettings,
  } = useApp();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<AdminTab>("audits");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    if (authLoading) return;
    if (!user || user.role !== "ADMIN") {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        const body = await res.json().catch(() => ({}));
        setLoadError(body.error || "Unable to load admin operations data.");
        setData(null);
      }
    } catch {
      setLoadError("Network error while loading admin operations console.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (!authLoading && !user) {
      window.location.replace("/auth?next=%2Fadmin");
    }
  }, [authLoading, user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function patchSpace(
    spaceId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusyId(spaceId);
    try {
      const res = await fetch(`/api/admin/spaces/${spaceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Space update failed.");
        return;
      }
      toast.success(successMsg);
      await loadOverview();
    } catch {
      toast.error("Network error while updating listing.");
    } finally {
      setBusyId(null);
    }
  }

  async function patchUser(
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "User update failed.");
        return;
      }
      toast.success(successMsg);
      await loadOverview();
    } catch {
      toast.error("Network error while updating user.");
    } finally {
      setBusyId(null);
    }
  }

  async function patchDeal(
    dealId: string,
    payload: {
      action: "RELEASE_ESCROW" | "REFUND_ESCROW" | "ADMIN_CANCEL";
      notes?: string;
    },
    successMsg: string
  ) {
    setBusyId(dealId);
    try {
      const res = await fetch(`/api/admin/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Deal intervention failed.");
        return;
      }
      toast.success(successMsg);
      await loadOverview();
    } catch {
      toast.error("Network error while updating deal escrow.");
    } finally {
      setBusyId(null);
    }
  }

  async function patchDueDiligence(
    orderId: string,
    payload: { status: "ORDERED" | "IN_REVIEW" | "DELIVERED"; reportSummary?: string },
    successMsg: string
  ) {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/due-diligence/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Due diligence update failed.");
        return;
      }
      toast.success(successMsg);
      await loadOverview();
    } catch {
      toast.error("Network error while updating due diligence dossier.");
    } finally {
      setBusyId(null);
    }
  }

  async function patchReferral(
    referralId: string,
    payload: {
      status: "NEW" | "QUALIFIED" | "CONTRACTED" | "COMMISSION_PAID";
      notes?: string;
    },
    successMsg: string
  ) {
    setBusyId(referralId);
    try {
      const res = await fetch(`/api/admin/referrals/${referralId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Partner referral update failed.");
        return;
      }
      toast.success(successMsg);
      await loadOverview();
    } catch {
      toast.error("Network error while updating partner referral.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveSettings(entries: Record<string, number>) {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: entries }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Failed to save platform settings.");
        return;
      }
      toast.success("Platform monetization settings saved.");
      await Promise.all([loadOverview(), refreshPublicSettings()]);
    } catch {
      toast.error("Network error while saving settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  if (!authLoading && (!user || user.role !== "ADMIN")) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--champagne-soft)] text-[var(--champagne)]">
          <ShieldCheck size={30} weight="fill" />
        </div>
        <h1 className="mt-4 text-3xl font-normal tracking-[-0.03em] text-[var(--fg)]">
          Administrator Authentication Required
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          This operations console is strictly restricted to verified ShareYourSpace administrators. Sign in with administrator credentials to continue.
        </p>
        <Link
          href="/auth?next=/admin"
          className="btn-pill-primary mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm"
        >
          Sign In as Administrator
        </Link>
      </div>
    );
  }

  if (loading || authLoading) {
    return (
      <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="h-10 w-72 animate-pulse rounded-full bg-[var(--bg-subtle)]" />
          <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-2xl bg-[var(--bg-card)]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-normal text-[var(--fg)]">
          Unable to Load Admin Operations
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          {loadError || "Please retry loading the console."}
        </p>
        <button
          type="button"
          onClick={loadOverview}
          className="btn-pill-primary mt-5 px-5 py-2.5 text-xs"
        >
          Retry
        </button>
      </div>
    );
  }

  const usdRate =
    Number(data.settings.usd_exchange_rate) ||
    platformSettings.usd_exchange_rate;

  return (
    <section className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-10 sm:py-12">
      <section className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-normal tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
              <ShieldCheck size={30} weight="fill" className="text-[var(--emerald)]" />
              Admin Operations Console
            </h1>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">
              Compliance audits, KYC governance, escrow release oversight, revenue analytics, and fee controls.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="btn-pill-secondary px-5 py-2 text-xs"
          >
            View Deal Rooms
          </Link>
        </header>

        {/* Executive KPI Grid */}
        <section aria-label="Executive metrics" className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Platform Net Fees</div>
            <div className="tabular mt-1.5 text-xl font-semibold text-[var(--emerald)]">
              {formatMoney(data.metrics.platformRevenueBdt, currency, locale, true, usdRate)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Gross Volume</div>
            <div className="tabular mt-1.5 text-xl font-semibold text-[var(--fg)]">
              {formatMoney(data.metrics.totalGrossBdt, currency, locale, true, usdRate)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Active Escrow Held</div>
            <div className="tabular mt-1.5 text-xl font-semibold text-[var(--champagne)]">
              {formatMoney(data.metrics.escrowHeldBdt, currency, locale, true, usdRate)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Verified / Pending</div>
            <div className="tabular mt-1.5 text-xl font-semibold text-[var(--fg)]">
              {data.metrics.verifiedSpaces} / {data.metrics.pendingAudits}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Users / Pending KYC</div>
            <div className="tabular mt-1.5 text-xl font-semibold text-[var(--fg)]">
              {data.metrics.totalUsers} / {data.metrics.pendingKycUsers}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Active / Closed Deals</div>
            <div className="tabular mt-1.5 text-xl font-semibold text-[var(--fg)]">
              {data.metrics.activeDeals} / {data.metrics.closedDeals}
            </div>
          </div>
        </section>

        {/* Navigation Tabs */}
        <nav
          aria-label="Admin console sections"
          className="mt-8 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3"
        >
          {[
            {
              id: "audits" as const,
              label: `Inventory & Audits (${data.spaces.length})`,
              icon: Buildings,
            },
            {
              id: "users" as const,
              label: `Users & KYC (${data.users.length})`,
              icon: Users,
            },
            {
              id: "deals" as const,
              label: `Deals & Escrow (${data.deals.length})`,
              icon: Handshake,
            },
            {
              id: "revenue" as const,
              label: `Revenue & Payouts (${data.payments.length})`,
              icon: CurrencyCircleDollar,
            },
            {
              id: "settings" as const,
              label: "Settings",
              icon: Sliders,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "pressable inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  tab === item.id
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                )}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <section className="mt-6">
          {tab === "audits" && (
            <InventoryAuditsTab
              spaces={data.spaces}
              busyId={busyId}
              onPatchSpace={patchSpace}
            />
          )}

          {tab === "users" && (
            <UsersKycTab
              users={data.users}
              currentAdminId={user?.id ?? ""}
              busyId={busyId}
              onPatchUser={patchUser}
            />
          )}

          {tab === "deals" && (
            <DealsEscrowTab
              deals={data.deals}
              currency={currency}
              locale={locale}
              usdRate={usdRate}
              busyId={busyId}
              onPatchDeal={patchDeal}
            />
          )}

          {tab === "revenue" && (
            <RevenuePayoutsTab
              metrics={data.metrics}
              payments={data.payments}
              payouts={data.payouts}
              dueDiligenceOrders={data.dueDiligenceOrders}
              partnerReferrals={data.partnerReferrals}
              auditLogs={data.auditLogs}
              currency={currency}
              locale={locale}
              usdRate={usdRate}
              busyId={busyId}
              onPatchDueDiligence={patchDueDiligence}
              onPatchReferral={patchReferral}
            />
          )}

          {tab === "settings" && (
            <SettingsTab
              settings={data.settings}
              saving={savingSettings}
              onSaveSettings={saveSettings}
            />
          )}
        </section>
      </section>
    </section>
  );
}
