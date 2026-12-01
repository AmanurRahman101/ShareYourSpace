"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  SealCheck,
  CurrencyCircleDollar,
  Buildings,
  Users,
  Sliders,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

interface AdminOverview {
  metrics: {
    totalUsers: number;
    totalSpaces: number;
    verifiedSpaces: number;
    pendingAudits: number;
    activeDeals: number;
    closedDeals: number;
    totalRevenueBdt: number;
    totalEscrowHeldBdt: number;
  };
  users: {
    id: string;
    name: string;
    email: string;
    role: string;
    companyName: string | null;
    nidVerified: boolean;
    subscriptionTier: string;
  }[];
  spaces: {
    id: string;
    slug: string;
    title: string;
    zone: string;
    city: string;
    verificationStatus: string;
    fireNocVerified: boolean;
    boostTier: string;
    status: string;
  }[];
  payments: {
    id: string;
    referenceCode: string;
    paymentType: string;
    method: string;
    amountBdt: number;
    platformFeeBdt: number;
    description: string;
  }[];
  settings: Record<string, string>;
}

export default function AdminCommandCenterPage() {
  const { user, loginDemo, currency, locale } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<"audit" | "users" | "revenue" | "settings">("audit");
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function adminPatch(payload: Record<string, unknown>, message: string) {
    const res = await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast.success(message);
      await loadOverview();
    } else {
      toast.error("Admin update failed.");
    }
  }

  if (!loading && (!user || user.role !== "ADMIN")) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--champagne-soft)] text-[var(--champagne)]">
          <ShieldCheck size={30} weight="fill" />
        </div>
        <h1 className="mt-4 text-3xl font-bold text-[var(--fg)]">
          Super Admin Control Center
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Approve RAJUK &amp; Fire NOC audits, manage user KYC, monitor platform escrow balances, and configure Bangladesh monetization fees.
        </p>
        <button
          type="button"
          onClick={() => loginDemo("ADMIN")}
          className="btn-pill-primary mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm"
        >
          1-Click Switch to Super Admin
        </button>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-[var(--fg-muted)]">
        Loading Admin Command Center...
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-normal tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
              <ShieldCheck size={30} weight="fill" className="text-[var(--emerald)]" />
              Platform Command Center
            </h1>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">
              Full operational control over verification audits, user KYC, monetization revenue, and fee rates.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="btn-pill-secondary px-5 py-2 text-xs"
          >
            View All Deal Rooms
          </Link>
        </div>

        {/* Executive KPI Grid */}
        <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Platform Revenue (Net Fees)</div>
            <div className="tabular mt-1.5 text-2xl font-bold text-[var(--emerald)]">
              {formatMoney(data.metrics.totalRevenueBdt, currency, locale, false)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Active Escrow Held</div>
            <div className="tabular mt-1.5 text-2xl font-bold text-[var(--champagne)]">
              {formatMoney(data.metrics.totalEscrowHeldBdt, currency, locale, false)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Verified / Pending Audits</div>
            <div className="tabular mt-1.5 text-2xl font-bold text-[var(--fg)]">
              {data.metrics.verifiedSpaces} / {data.metrics.pendingAudits}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Active / Closed Deals</div>
            <div className="tabular mt-1.5 text-2xl font-bold text-[var(--fg)]">
              {data.metrics.activeDeals} / {data.metrics.closedDeals}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
          {[
            { id: "audit", label: `Inventory & Audits (${data.spaces.length})`, icon: Buildings },
            { id: "users", label: `Users & KYC (${data.users.length})`, icon: Users },
            { id: "revenue", label: `Revenue Ledger (${data.payments.length})`, icon: CurrencyCircleDollar },
            { id: "settings", label: "Monetization Fee Rules", icon: Sliders },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={cn(
                  "pressable inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  tab === t.id
                    ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                    : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                )}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {tab === "audit" && (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--fg-muted)]">
                  <tr>
                    <th className="p-4">Commercial Space</th>
                    <th className="p-4">Audit Status</th>
                    <th className="p-4">Fire NOC</th>
                    <th className="p-4">Boost Tier</th>
                    <th className="p-4">Listing Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.spaces.map((sp) => (
                    <tr key={sp.id}>
                      <td className="p-4">
                        <Link
                          href={`/spaces/${sp.slug}`}
                          className="font-semibold text-[var(--fg)] hover:text-[var(--emerald)]"
                        >
                          {sp.title.replace(/\s*—\s*/g, ", ")}
                        </Link>
                        <div className="text-xs text-[var(--fg-muted)]">
                          {sp.zone}, {sp.city}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "rounded-md px-2 py-0.5 text-[11px] font-bold",
                              sp.verificationStatus === "VERIFIED"
                                ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                                : sp.verificationStatus === "PENDING_AUDIT"
                                ? "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                                : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                            )}
                          >
                            {sp.verificationStatus}
                          </span>
                          {sp.verificationStatus !== "VERIFIED" && (
                            <button
                              type="button"
                              onClick={() =>
                                adminPatch(
                                  {
                                    target: "SPACE",
                                    id: sp.id,
                                    verificationStatus: "VERIFIED",
                                    verificationNotes: "Approved by Super Admin RAJUK & Fire compliance team.",
                                  },
                                  `Verified badge approved for ${sp.zone}.`
                                )
                              }
                              className="btn-pill-primary inline-flex items-center gap-1 px-3 py-1 text-[11px]"
                            >
                              <SealCheck size={13} weight="bold" />
                              Approve
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { target: "SPACE", id: sp.id, fireNocVerified: !sp.fireNocVerified },
                              "Fire NOC flag updated."
                            )
                          }
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-xs font-semibold",
                            sp.fireNocVerified
                              ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                              : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                          )}
                        >
                          {sp.fireNocVerified ? "Verified" : "Mark Verified"}
                        </button>
                      </td>
                      <td className="p-4">
                        <select
                          aria-label="Boost tier"
                          value={sp.boostTier}
                          onChange={(e) =>
                            adminPatch(
                              { target: "SPACE", id: sp.id, boostTier: e.target.value },
                              `Boost tier changed to ${e.target.value}.`
                            )
                          }
                          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-semibold"
                        >
                          <option value="STANDARD">STANDARD</option>
                          <option value="FEATURED">FEATURED</option>
                          <option value="SIGNATURE">SIGNATURE</option>
                        </select>
                      </td>
                      <td className="p-4">
                        <select
                          aria-label="Space status"
                          value={sp.status}
                          onChange={(e) =>
                            adminPatch(
                              { target: "SPACE", id: sp.id, status: e.target.value },
                              `Listing status set to ${e.target.value}.`
                            )
                          }
                          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-semibold"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="UNDER_OFFER">UNDER OFFER</option>
                          <option value="LEASED">LEASED</option>
                          <option value="SOLD">SOLD</option>
                          <option value="ARCHIVED">ARCHIVED</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "users" && (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--fg-muted)]">
                  <tr>
                    <th className="p-4">Member</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">NID / KYC</th>
                    <th className="p-4">Pro SaaS Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="p-4">
                        <div className="font-semibold text-[var(--fg)]">{u.name}</div>
                        <div className="text-xs text-[var(--fg-muted)]">
                          {u.email} {u.companyName ? `· ${u.companyName}` : ""}
                        </div>
                      </td>
                      <td className="p-4 text-xs font-bold text-[var(--fg)]">{u.role}</td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { target: "USER", id: u.id, nidVerified: !u.nidVerified },
                              `KYC status updated for ${u.name}.`
                            )
                          }
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-xs font-semibold",
                            u.nidVerified
                              ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                              : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                          )}
                        >
                          {u.nidVerified ? "NID Verified" : "Approve NID"}
                        </button>
                      </td>
                      <td className="p-4">
                        <select
                          aria-label="Subscription tier"
                          value={u.subscriptionTier}
                          onChange={(e) =>
                            adminPatch(
                              { target: "USER", id: u.id, subscriptionTier: e.target.value },
                              `Updated ${u.name} to ${e.target.value}.`
                            )
                          }
                          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-semibold"
                        >
                          <option value="FREE">FREE</option>
                          <option value="GROWTH_BROKER">GROWTH BROKER</option>
                          <option value="DEVELOPER_PRO">DEVELOPER PRO</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "revenue" && (
            <div className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--fg-muted)]">
                  <tr>
                    <th className="p-4">Ref</th>
                    <th className="p-4">Stream</th>
                    <th className="p-4">Gateway</th>
                    <th className="p-4">Description</th>
                    <th className="p-4 text-right">Gross Volume</th>
                    <th className="p-4 text-right">Platform Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="tabular p-4 font-semibold text-[var(--emerald)]">{p.referenceCode}</td>
                      <td className="p-4 text-xs font-semibold">{p.paymentType.replace("_", " ")}</td>
                      <td className="p-4 text-xs text-[var(--fg-muted)]">{p.method}</td>
                      <td className="p-4 text-xs text-[var(--fg-muted)]">{p.description}</td>
                      <td className="tabular p-4 text-right font-semibold">
                        {formatMoney(p.amountBdt, currency, locale, false)}
                      </td>
                      <td className="tabular p-4 text-right font-bold text-[var(--emerald)]">
                        {formatMoney(p.platformFeeBdt, currency, locale, false)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "settings" && (
            <div className="grid grid-cols-1 gap-4 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(data.settings).map(([key, value]) => (
                <div key={key} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                  <label className="block text-xs font-medium text-[var(--fg-muted)]">
                    {key.replace(/_/g, " ")}
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      defaultValue={value}
                      id={`setting-${key}`}
                      className="field-input tabular py-1.5"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById(`setting-${key}`) as HTMLInputElement | null;
                        if (el) {
                          adminPatch(
                            { target: "SETTING", key, value: el.value },
                            `Saved setting ${key}.`
                          );
                        }
                      }}
                      className="btn-pill-primary shrink-0 px-4 py-1.5 text-xs"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
