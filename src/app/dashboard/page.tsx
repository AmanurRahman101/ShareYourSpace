"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Buildings,
  Handshake,
  BookmarkSimple,
  Receipt,
  Sparkle,
  SealCheck,
  ArrowRight,
  Plus,
  ShieldCheck,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney, formatPriceWithUnit } from "@/modules/i18n/format";
import { cn, formatShortDate } from "@/lib/utils";
import type { SpaceCardItem } from "@/components/spaces/SpaceCard";

interface DealSummary {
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

interface PaymentItem {
  id: string;
  referenceCode: string;
  paymentType: string;
  method: string;
  amountBdt: number;
  status: string;
  description: string;
  createdAt: string;
}

export default function DashboardPage() {
  const { user, authLoading, currency, locale, openCheckout } = useApp();
  const [tab, setTab] = useState<"deals" | "listings" | "saved" | "payments">("deals");
  const [deals, setDeals] = useState<DealSummary[]>([]);
  const [mySpaces, setMySpaces] = useState<SpaceCardItem[]>([]);
  const [savedList, setSavedList] = useState<SpaceCardItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [dRes, sRes, svRes, pRes] = await Promise.all([
        fetch("/api/deals", { cache: "no-store" }),
        fetch(`/api/spaces?ownerId=${user.id}&includeAll=true`, { cache: "no-store" }),
        fetch("/api/saved", { cache: "no-store" }),
        fetch("/api/payments", { cache: "no-store" }),
      ]);
      const [dJson, sJson, svJson, pJson] = await Promise.all([
        dRes.json(),
        sRes.json(),
        svRes.json(),
        pRes.json(),
      ]);
      setDeals(dJson.deals || []);
      setMySpaces(sJson.spaces || []);
      setSavedList(svJson.saved || []);
      setPayments(pJson.payments || []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) loadAll();
  }, [authLoading, loadAll]);

  async function updateListingStatus(spaceId: string, status: string) {
    const res = await fetch(`/api/spaces/${spaceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Space status updated to ${status}.`);
      loadAll();
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-[var(--fg)]">Sign in to your Command Dashboard</h1>
        <p className="mt-3 text-sm text-[var(--fg-muted)]">
          Manage your active commercial Deal Rooms, listed properties, bKash boosts, and escrow receipts.
        </p>
        <Link
          href="/auth"
          className="pressable mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--emerald)] px-6 py-3 text-sm font-semibold text-[var(--emerald-fg)]"
        >
          Sign In / 1-Click Demo Personas
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Top Greeting & Role Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-3xl font-normal tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
                {user?.name}
              </h1>
              <span className="rounded-full bg-[var(--emerald-soft)] px-3 py-0.5 text-xs font-medium text-[var(--emerald)]">
                {user?.role}
              </span>
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-0.5 text-xs font-medium text-[var(--fg)]">
                {user?.subscriptionTier.replace("_", " ")}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">
              {user?.companyName || "ShareYourSpace Verified Member"} &bull; {user?.phone}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="btn-pill-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <ShieldCheck size={16} weight="fill" />
                Admin Command Center
              </Link>
            )}
            <Link
              href="/list"
              className="btn-pill-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs"
            >
              <Plus size={15} weight="bold" />
              List New Space
            </Link>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Active Deal Rooms</div>
            <div className="tabular mt-1.5 text-3xl font-bold text-[var(--fg)]">{deals.length}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Published Spaces</div>
            <div className="tabular mt-1.5 text-3xl font-bold text-[var(--emerald)]">{mySpaces.length}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Saved Shortlist</div>
            <div className="tabular mt-1.5 text-3xl font-bold text-[var(--fg)]">{savedList.length}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="text-xs text-[var(--fg-muted)]">Settled Transactions</div>
            <div className="tabular mt-1.5 text-3xl font-bold text-[var(--champagne)]">
              {formatMoney(
                payments.reduce((a, p) => a + p.amountBdt, 0),
                currency,
                locale,
                true
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
          {[
            { id: "deals", label: `Deal Rooms (${deals.length})`, icon: Handshake },
            { id: "listings", label: `My Listings (${mySpaces.length})`, icon: Buildings },
            { id: "saved", label: `Shortlist (${savedList.length})`, icon: BookmarkSimple },
            { id: "payments", label: `Payments & Escrow (${payments.length})`, icon: Receipt },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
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
            <div className="h-60 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]" />
          ) : tab === "deals" ? (
            deals.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-12 text-center">
                <p className="text-sm text-[var(--fg-muted)]">No active Deal Rooms yet.</p>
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
                    className="hover-lift flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 sm:p-5"
                  >
                    <div className="flex items-center gap-4">
                      {d.space && (
                        <img
                          src={d.space.heroImage}
                          alt={d.space.title}
                          className="h-16 w-24 shrink-0 rounded-xl object-cover"
                        />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular text-xs font-bold text-[var(--emerald)]">
                            {d.dealCode}
                          </span>
                          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--fg)]">
                            {d.stage.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="mt-1 text-base font-bold text-[var(--fg)]">
                          {d.space?.title.replace(/\s*—\s*/g, ", ")}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
                          {d.selectedUnitLabel} &bull; Buyer: {d.buyer?.name} &bull; Seller: {d.seller?.name}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="tabular text-sm font-bold text-[var(--fg)]">
                          {formatMoney(d.offeredPriceBdt, currency, locale, true)}
                        </div>
                        <div className="tabular text-[11px] text-[var(--fg-subtle)]">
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
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-12 text-center">
                <p className="text-sm text-[var(--fg-muted)]">You have not published any spaces yet.</p>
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
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={sp.heroImage}
                        alt={sp.title}
                        className="h-16 w-24 shrink-0 rounded-xl object-cover"
                      />
                      <div>
                        <Link
                          href={`/spaces/${sp.slug}`}
                          className="text-base font-bold text-[var(--fg)] hover:text-[var(--emerald)]"
                        >
                          {sp.title.replace(/\s*—\s*/g, ", ")}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                          <span>{sp.zone}, {sp.city}</span>
                          <span className="tabular font-semibold text-[var(--fg)]">
                            {formatPriceWithUnit(sp.priceAmountBdt, sp.priceUnit, currency, locale)}
                          </span>
                          <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold">
                            {sp.boostTier}
                          </span>
                          <span className="rounded bg-[var(--emerald-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--emerald)]">
                            {sp.verificationStatus}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Listing status"
                        value={sp.status}
                        onChange={(e) => updateListingStatus(sp.id, e.target.value)}
                        className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg)]"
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
                            amountBdt: 15000,
                            paymentType: "LISTING_BOOST",
                            spaceId: sp.id,
                            metadata: { boostTier: "SIGNATURE" },
                            onSuccess: loadAll,
                          })
                        }
                        className="btn-pill-secondary inline-flex items-center gap-1 px-3.5 py-1.5 text-xs"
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
                              amountBdt: 12500,
                              paymentType: "VERIFICATION_AUDIT",
                              spaceId: sp.id,
                              onSuccess: loadAll,
                            })
                          }
                          className="btn-pill-primary inline-flex items-center gap-1 px-3.5 py-1.5 text-xs"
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
                  className="hover-lift overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]"
                >
                  <img src={sp.heroImage} alt={sp.title} className="aspect-[16/10] w-full object-cover" />
                  <div className="p-4">
                    <div className="text-xs text-[var(--emerald)]">{sp.zone}, {sp.city}</div>
                    <div className="mt-1 line-clamp-2 text-sm font-bold text-[var(--fg)]">
                      {sp.title.replace(/\s*—\s*/g, ", ")}
                    </div>
                    <div className="tabular mt-2 text-sm font-bold text-[var(--fg)]">
                      {formatPriceWithUnit(sp.priceAmountBdt, sp.priceUnit, currency, locale)}
                    </div>
                  </div>
                </Link>
              ))}
              {savedList.length === 0 && (
                <div className="col-span-full rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-12 text-center text-sm text-[var(--fg-muted)]">
                  No shortlisted spaces yet. Click the bookmark icon on any listing to save it here.
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]">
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
                      <td className="tabular p-4 font-semibold text-[var(--emerald)]">{p.referenceCode}</td>
                      <td className="p-4 text-xs font-semibold text-[var(--fg)]">{p.paymentType.replace("_", " ")}</td>
                      <td className="p-4 text-xs text-[var(--fg-muted)]">{p.method}</td>
                      <td className="p-4 text-xs text-[var(--fg-muted)]">{p.description}</td>
                      <td className="tabular p-4 text-right font-bold text-[var(--fg)]">
                        {formatMoney(p.amountBdt, currency, locale, false)}
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-sm text-[var(--fg-muted)]">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
