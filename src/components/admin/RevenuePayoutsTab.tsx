"use client";

import React, { useMemo, useState } from "react";
import {
  CaretDown,
  ClockCounterClockwise,
  CurrencyCircleDollar,
  PaintBrushBroad,
  ShieldCheck,
  Vault,
} from "@phosphor-icons/react";
import {
  formatMoney,
  formatPaymentMethod,
  formatPaymentType,
  formatStatusLabel,
  type CurrencyMode,
  type Locale,
} from "@/modules/i18n/format";
import { cn } from "@/lib/utils";
import type {
  AdminAuditLogRow,
  AdminDueDiligenceRow,
  AdminMetrics,
  AdminPartnerReferralRow,
  AdminPaymentRow,
  AdminPayoutRow,
} from "./types";

interface RevenuePayoutsTabProps {
  metrics?: AdminMetrics;
  payments: AdminPaymentRow[];
  payouts: AdminPayoutRow[];
  dueDiligenceOrders?: AdminDueDiligenceRow[];
  partnerReferrals?: AdminPartnerReferralRow[];
  auditLogs: AdminAuditLogRow[];
  currency: CurrencyMode;
  locale: Locale;
  usdRate: number;
  busyId?: string | null;
  onPatchDueDiligence?: (
    orderId: string,
    payload: { status: "ORDERED" | "IN_REVIEW" | "DELIVERED"; reportSummary?: string },
    successMsg: string
  ) => Promise<void>;
  onPatchReferral?: (
    referralId: string,
    payload: {
      status: "NEW" | "QUALIFIED" | "CONTRACTED" | "COMMISSION_PAID";
      notes?: string;
    },
    successMsg: string
  ) => Promise<void>;
}

export function RevenuePayoutsTab({
  metrics,
  payments,
  payouts,
  dueDiligenceOrders = [],
  partnerReferrals = [],
  auditLogs,
  currency,
  locale,
  usdRate,
  busyId,
  onPatchDueDiligence,
  onPatchReferral,
}: RevenuePayoutsTabProps) {
  const [ddNotes, setDdNotes] = useState<Record<string, string>>({});
  const byGateway = useMemo(() => {
    const map = new Map<string, { gross: number; fee: number; count: number }>();
    for (const p of payments) {
      if (p.status === "REFUNDED") continue;
      const cur = map.get(p.method) ?? { gross: 0, fee: 0, count: 0 };
      cur.gross += p.amountBdt;
      cur.fee += p.platformFeeBdt;
      cur.count += 1;
      map.set(p.method, cur);
    }
    return Array.from(map.entries());
  }, [payments]);

  const byStream = useMemo(() => {
    const map = new Map<string, { gross: number; fee: number; count: number }>();
    for (const p of payments) {
      if (p.status === "REFUNDED") continue;
      const cur = map.get(p.paymentType) ?? { gross: 0, fee: 0, count: 0 };
      cur.gross += p.amountBdt;
      cur.fee += p.platformFeeBdt;
      cur.count += 1;
      map.set(p.paymentType, cur);
    }
    return Array.from(map.entries());
  }, [payments]);

  return (
    <div className="space-y-6">
      {/* Bangladesh CRE Commercial Pipeline Strip */}
      {metrics && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Brokerage Mandate Pipeline</div>
            <div className="tabular mt-1 text-lg font-semibold text-[var(--emerald)]">
              {formatMoney(metrics.brokeragePipelineBdt ?? 0, currency, locale, true, usdRate)}
            </div>
            <div className="tabular mt-0.5 text-xs text-[var(--fg-muted)]">
              Collected: {formatMoney(metrics.brokerageCollectedBdt ?? 0, currency, locale, true, usdRate)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Fit-Out &amp; Partner Pipeline</div>
            <div className="tabular mt-1 text-lg font-semibold text-[var(--champagne)]">
              {formatMoney(metrics.partnerReferralPipelineBdt ?? 0, currency, locale, true, usdRate)}
            </div>
            <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
              {partnerReferrals.length} B2B partner {partnerReferrals.length === 1 ? "referral" : "referrals"}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Verified Lead Unlocks</div>
            <div className="tabular mt-1 text-lg font-semibold text-[var(--fg)]">
              {metrics.leadUnlocksCount ?? 0}
            </div>
            <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
              Anti-bypass credit redemptions
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="text-xs text-[var(--fg-muted)]">Buyer Legal Dossiers</div>
            <div className="tabular mt-1 text-lg font-semibold text-[var(--fg)]">
              {dueDiligenceOrders.length} ({metrics.pendingDueDiligence ?? 0} open)
            </div>
            <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
              48-hr RAJUK &amp; Khatian SLA
            </div>
          </div>
        </div>
      )}

      {/* Analytics Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5">
          <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--fg)]">
            <CurrencyCircleDollar size={18} className="text-[var(--emerald)]" />
            Revenue by Monetization Stream
          </h2>
          <div className="mt-4 space-y-2.5">
            {byStream.map(([stream, stat]) => (
              <div
                key={stream}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-[var(--fg)]">
                    {formatPaymentType(stream)}
                  </div>
                  <div className="text-[var(--fg-muted)]">
                    {stat.count} {stat.count === 1 ? "transaction" : "transactions"}
                  </div>
                </div>
                <div className="text-right tabular">
                  <div className="font-semibold text-[var(--emerald)]">
                    {formatMoney(stat.fee, currency, locale, false, usdRate)} net
                  </div>
                  <div className="text-[var(--fg-muted)]">
                    {formatMoney(stat.gross, currency, locale, false, usdRate)} gross
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5">
          <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--fg)]">
            <Vault size={18} className="text-[var(--champagne)]" />
            Settlement Volume by Bangladesh Channel
          </h2>
          <div className="mt-4 space-y-2.5">
            {byGateway.map(([method, stat]) => (
              <div
                key={method}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-[var(--fg)]">
                    {formatPaymentMethod(method)}
                  </div>
                  <div className="text-[var(--fg-muted)]">{stat.count} settled</div>
                </div>
                <div className="text-right tabular">
                  <div className="font-semibold text-[var(--fg)]">
                    {formatMoney(stat.gross, currency, locale, false, usdRate)}
                  </div>
                  <div className="text-[var(--emerald)]">
                    {formatMoney(stat.fee, currency, locale, false, usdRate)} fee
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Seller Payout Settlement Ledger */}
      <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5">
        <h2 className="text-sm font-medium text-[var(--fg)]">
          Escrow &amp; Seller Payout Ledger ({payouts.length})
        </h2>
        {payouts.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--fg-muted)]">
            No escrow or flex booking payout entries recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--fg-muted)]">
                <tr>
                  <th className="pb-3 pr-3">Ref</th>
                  <th className="pb-3 pr-3">Deal / Space</th>
                  <th className="pb-3 pr-3">Seller</th>
                  <th className="pb-3 pr-3">Payout Status</th>
                  <th className="pb-3 pr-3 text-right">Gross</th>
                  <th className="pb-3 text-right">Net Seller Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {payouts.map((po) => (
                  <tr key={po.id}>
                    <td className="tabular py-3 pr-3 font-medium text-[var(--emerald)]">
                      {po.referenceCode}
                    </td>
                    <td className="py-3 pr-3 text-[var(--fg)]">
                      {po.dealCode ? `${po.dealCode} • ` : ""}
                      {po.spaceTitle || formatPaymentType(po.paymentType)}
                    </td>
                    <td className="py-3 pr-3 text-[var(--fg-muted)]">
                      {po.sellerName}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium",
                          po.payoutStatus === "RELEASED"
                            ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                            : po.payoutStatus === "REFUNDED"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                        )}
                      >
                        {formatStatusLabel(po.payoutStatus)}
                      </span>
                    </td>
                    <td className="tabular py-3 pr-3 text-right text-[var(--fg)]">
                      {formatMoney(po.grossAmountBdt, currency, locale, false, usdRate)}
                    </td>
                    <td className="tabular py-3 text-right font-semibold text-[var(--fg)]">
                      {formatMoney(po.netPayoutBdt, currency, locale, false, usdRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full Payment Ledger */}
      <div className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[var(--border)] text-xs text-[var(--fg-muted)]">
            <tr>
              <th className="p-4">Ref</th>
              <th className="p-4">Stream</th>
              <th className="p-4">Gateway</th>
              <th className="p-4">Status</th>
              <th className="p-4">Description</th>
              <th className="p-4 text-right">Gross Volume</th>
              <th className="p-4 text-right">Platform Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="tabular p-4 text-xs font-semibold text-[var(--emerald)]">
                  {p.referenceCode}
                </td>
                <td className="p-4 text-xs font-medium text-[var(--fg)]">
                  {formatPaymentType(p.paymentType)}
                </td>
                <td className="p-4 text-xs text-[var(--fg-muted)]">
                  {formatPaymentMethod(p.method)}
                </td>
                <td className="p-4 text-xs">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-medium",
                      p.status === "REFUNDED"
                        ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                        : "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                    )}
                  >
                    {formatStatusLabel(p.status)}
                  </span>
                </td>
                <td className="p-4 text-xs text-[var(--fg-muted)]">
                  {p.description}
                </td>
                <td className="tabular p-4 text-right text-xs font-semibold text-[var(--fg)]">
                  {formatMoney(p.amountBdt, currency, locale, false, usdRate)}
                </td>
                <td className="tabular p-4 text-right text-xs font-semibold text-[var(--emerald)]">
                  {formatMoney(p.platformFeeBdt, currency, locale, false, usdRate)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Buyer Legal Due Diligence Fulfillment Queue */}
      <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5">
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--fg)]">
          <ShieldCheck size={18} className="text-[var(--emerald)]" />
          Buyer-Paid Legal &amp; RAJUK Due Diligence Queue ({dueDiligenceOrders.length})
        </h2>
        {dueDiligenceOrders.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--fg-muted)]">
            No buyer due diligence dossiers ordered yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {dueDiligenceOrders.map((order) => {
              const isBusy = busyId === order.id;
              const draftSummary = ddNotes[order.id] ?? "";
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[var(--fg)]">{order.spaceTitle}</span>{" "}
                      <span className="text-[var(--fg-muted)]">
                        &bull; Buyer: {order.buyerName} ({order.buyerEmail})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular font-semibold text-[var(--emerald)]">
                        {formatMoney(order.amountBdt, currency, locale, false, usdRate)}
                      </span>
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg)]">
                        {formatStatusLabel(order.status)}
                      </span>
                    </div>
                  </div>
                  {order.reportSummary && (
                    <div className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs text-[var(--fg-muted)]">
                      <span className="font-medium text-[var(--fg)]">Filed Dossier Summary: </span>
                      {order.reportSummary}
                    </div>
                  )}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={draftSummary}
                      onChange={(e) =>
                        setDdNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder={
                        order.reportSummary
                          ? "Enter new findings to update dossier summary..."
                          : "Compliance dossier findings (RAJUK permit, Khatian chain, Fire NOC)..."
                      }
                      aria-label={`Due diligence summary for ${order.spaceTitle}`}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3.5 py-2 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)]"
                    />
                    {onPatchDueDiligence && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onPatchDueDiligence(
                              order.id,
                              {
                                status: "IN_REVIEW",
                                reportSummary:
                                  draftSummary.trim() || order.reportSummary || undefined,
                              },
                              `Marked dossier for ${order.spaceTitle} IN REVIEW.`
                            )
                          }
                          className="btn-pill-secondary h-9 px-3.5 text-xs disabled:opacity-50"
                        >
                          In Review
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onPatchDueDiligence(
                              order.id,
                              {
                                status: "DELIVERED",
                                reportSummary:
                                  draftSummary.trim() ||
                                  order.reportSummary ||
                                  "RAJUK commercial occupancy, CS/RS/BS Khatian chain, and Fire NOC verified clean.",
                              },
                              `Delivered legal dossier to ${order.buyerName}.`
                            )
                          }
                          className="btn-pill-primary h-9 px-3.5 text-xs disabled:opacity-50"
                        >
                          Mark Delivered
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* B2B Fit-Out & Compliance Partner Referrals */}
      <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5">
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--fg)]">
          <PaintBrushBroad size={18} className="text-[var(--champagne)]" />
          B2B Fit-Out &amp; Compliance Partner Referrals ({partnerReferrals.length})
        </h2>
        {partnerReferrals.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--fg-muted)]">
            No commercial partner referral requests logged yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {partnerReferrals.map((ref) => {
              const isBusy = busyId === ref.id;
              return (
                <div
                  key={ref.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--fg)]">
                        {formatStatusLabel(ref.serviceType)}
                      </span>
                      {ref.dealCode && (
                        <span className="tabular font-medium text-[var(--emerald)]">{ref.dealCode}</span>
                      )}
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg)]">
                        {formatStatusLabel(ref.status)}
                      </span>
                    </div>
                    <div className="text-[var(--fg-muted)]">
                      Client: {ref.userName} ({ref.userEmail}) &bull; Budget:{" "}
                      <span className="tabular font-medium text-[var(--fg)]">
                        {formatMoney(ref.estimatedBudgetBdt, currency, locale, true, usdRate)}
                      </span>{" "}
                      &bull; Est. {ref.referralFeePct}% Commission:{" "}
                      <span className="tabular font-semibold text-[var(--champagne)]">
                        {formatMoney(ref.estimatedCommissionBdt, currency, locale, false, usdRate)}
                      </span>
                    </div>
                    {ref.notes && (
                      <div className="text-[var(--fg-muted)]">{ref.notes}</div>
                    )}
                  </div>
                  {onPatchReferral && (
                    <div className="relative inline-flex shrink-0 items-center self-start sm:self-center">
                      <select
                        aria-label={`Referral status for ${ref.id}`}
                        disabled={isBusy}
                        value={ref.status}
                        onChange={(e) =>
                          onPatchReferral(
                            ref.id,
                            {
                              status: e.target.value as
                                | "NEW"
                                | "QUALIFIED"
                                | "CONTRACTED"
                                | "COMMISSION_PAID",
                            },
                            `Updated partner referral status to ${e.target.value}.`
                          )
                        }
                        className="h-10 appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] pl-3.5 pr-8 text-xs font-medium leading-none text-[var(--fg)]"
                      >
                        <option value="NEW">New</option>
                        <option value="QUALIFIED">Qualified</option>
                        <option value="CONTRACTED">Contracted</option>
                        <option value="COMMISSION_PAID">Commission Paid</option>
                      </select>
                      <CaretDown
                        size={11}
                        weight="bold"
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin Audit Trail */}
      <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5">
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--fg)]">
          <ClockCounterClockwise size={18} className="text-[var(--fg-muted)]" />
          Admin Audit Trail ({auditLogs.length})
        </h2>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--fg-muted)]">
            No administrative mutations logged yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {auditLogs.slice(0, 30).map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--fg)]">
                    {log.action.replace(/_/g, " ")}
                  </span>{" "}
                  <span className="text-[var(--fg-muted)]">
                    on {log.targetType} ({log.targetId}) by {log.adminName}
                  </span>
                  {log.notes && (
                    <div className="mt-0.5 text-[var(--fg-muted)]">
                      Note: {log.notes}
                    </div>
                  )}
                </div>
                <div className="tabular shrink-0 text-xs text-[var(--fg-muted)]">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
