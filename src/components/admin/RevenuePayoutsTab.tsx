"use client";

import React, { useMemo } from "react";
import { ClockCounterClockwise, CurrencyCircleDollar, Vault } from "@phosphor-icons/react";
import { formatMoney, type CurrencyMode, type Locale } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";
import type {
  AdminAuditLogRow,
  AdminPaymentRow,
  AdminPayoutRow,
} from "./types";

interface RevenuePayoutsTabProps {
  payments: AdminPaymentRow[];
  payouts: AdminPayoutRow[];
  auditLogs: AdminAuditLogRow[];
  currency: CurrencyMode;
  locale: Locale;
  usdRate: number;
}

export function RevenuePayoutsTab({
  payments,
  payouts,
  auditLogs,
  currency,
  locale,
  usdRate,
}: RevenuePayoutsTabProps) {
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
                    {stream.replace(/_/g, " ")}
                  </div>
                  <div className="text-[var(--fg-subtle)]">{stat.count} transactions</div>
                </div>
                <div className="text-right tabular">
                  <div className="font-semibold text-[var(--emerald)]">
                    {formatMoney(stat.fee, currency, locale, false, usdRate)} net
                  </div>
                  <div className="text-[var(--fg-subtle)]">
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
                    {method.replace(/_/g, " ")}
                  </div>
                  <div className="text-[var(--fg-subtle)]">{stat.count} settled</div>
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
              <thead className="border-b border-[var(--border)] text-[var(--fg-subtle)]">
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
                      {po.spaceTitle || po.paymentType}
                    </td>
                    <td className="py-3 pr-3 text-[var(--fg-muted)]">
                      {po.sellerName}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                          po.payoutStatus === "RELEASED"
                            ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                            : po.payoutStatus === "REFUNDED"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                        )}
                      >
                        {po.payoutStatus}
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
                  {p.paymentType.replace(/_/g, " ")}
                </td>
                <td className="p-4 text-xs text-[var(--fg-muted)]">
                  {p.method.replace(/_/g, " ")}
                </td>
                <td className="p-4 text-xs">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                      p.status === "REFUNDED"
                        ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                        : "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                    )}
                  >
                    {p.status}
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
                    <div className="mt-0.5 text-[var(--fg-subtle)]">
                      Note: {log.notes}
                    </div>
                  )}
                </div>
                <div className="tabular shrink-0 text-[11px] text-[var(--fg-subtle)]">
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
