"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowCounterClockwise,
  ArrowUpRight,
  CheckCircle,
  MagnifyingGlass,
  Prohibit,
  Vault,
} from "@phosphor-icons/react";
import {
  formatMoney,
  formatStatusLabel,
  type CurrencyMode,
  type Locale,
} from "@/modules/i18n/format";
import { cn } from "@/lib/utils";
import type { AdminDealRow } from "./types";

interface DealsEscrowTabProps {
  deals: AdminDealRow[];
  currency: CurrencyMode;
  locale: Locale;
  usdRate: number;
  busyId: string | null;
  onPatchDeal: (
    dealId: string,
    payload: { action: "RELEASE_ESCROW" | "REFUND_ESCROW" | "ADMIN_CANCEL"; notes?: string },
    successMsg: string
  ) => Promise<void>;
}

const STAGE_FILTERS = [
  "ALL",
  "ESCROW_FUNDED",
  "ACCEPTED",
  "LOI_SUBMITTED",
  "CLOSED_WON",
  "CANCELLED",
] as const;

export function DealsEscrowTab({
  deals,
  currency,
  locale,
  usdRate,
  busyId,
  onPatchDeal,
}: DealsEscrowTabProps) {
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter((d) => {
      if (stageFilter !== "ALL" && d.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        d.dealCode.toLowerCase().includes(q) ||
        d.spaceTitle.toLowerCase().includes(q) ||
        d.buyerName.toLowerCase().includes(q) ||
        d.sellerName.toLowerCase().includes(q)
      );
    });
  }, [deals, query, stageFilter]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter deals by code, property, buyer, or seller..."
            aria-label="Filter deals and escrow records"
            className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STAGE_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={stageFilter === st}
              onClick={() => setStageFilter(st)}
              className={cn(
                "pressable rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                stageFilter === st
                  ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              {st === "ALL" ? "All" : formatStatusLabel(st)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--fg-muted)]">
          No deal rooms match the current stage filter.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((deal) => {
            const isBusy = busyId === deal.id;
            const isTerminal =
              deal.stage === "CLOSED_WON" || deal.stage === "CANCELLED";
            const canSettleEscrow =
              deal.stage === "ESCROW_FUNDED" && deal.escrowStatus === "HELD";
            const noteVal = notesById[deal.id] ?? "";

            return (
              <li key={deal.id}>
              <article
                className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular text-sm font-semibold text-[var(--emerald)]">
                        {deal.dealCode}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium",
                          deal.stage === "CLOSED_WON"
                            ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                            : deal.stage === "CANCELLED"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : deal.stage === "ESCROW_FUNDED"
                            ? "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                            : "bg-[var(--bg-subtle)] text-[var(--fg)]"
                        )}
                      >
                        {formatStatusLabel(deal.stage)}
                      </span>
                      {deal.escrowStatus !== "NONE" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg)]">
                          <Vault size={12} />
                          Escrow: {formatStatusLabel(deal.escrowStatus)}
                        </span>
                      )}
                    </div>

                    <div className="text-base font-medium text-[var(--fg)]">
                      {deal.spaceTitle}
                    </div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Buyer: <span className="text-[var(--fg)]">{deal.buyerName}</span>{" "}
                      ({deal.buyerEmail}) &rarr; Landlord:{" "}
                      <span className="text-[var(--fg)]">{deal.sellerName}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-left lg:text-right">
                      <div className="text-xs text-[var(--fg-muted)]">
                        Escrow Held / Fee
                      </div>
                      <div className="tabular text-sm font-semibold text-[var(--fg)]">
                        {formatMoney(deal.escrowAmountBdt, currency, locale, false, usdRate)}
                      </div>
                      <div className="tabular text-xs font-medium text-[var(--emerald)]">
                        Fee: {formatMoney(deal.platformFeeBdt, currency, locale, false, usdRate)}
                      </div>
                    </div>

                    <Link
                      href={`/deals/${deal.id}`}
                      className="btn-pill-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs"
                    >
                      <span>Open Deal Room</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>

                {!isTerminal && (
                  <div className="mt-4 flex flex-col gap-2.5 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [deal.id]: e.target.value,
                        }))
                      }
                      placeholder="Add compliance or escrow settlement note..."
                      aria-label={`Escrow settlement note for ${deal.dealCode}`}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {canSettleEscrow && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onPatchDeal(
                                deal.id,
                                {
                                  action: "RELEASE_ESCROW",
                                  notes:
                                    noteVal.trim() ||
                                    "Admin verified handover documents and released escrow.",
                                },
                                `Released escrow and closed ${deal.dealCode}.`
                              )
                            }
                            className="btn-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs disabled:opacity-50"
                          >
                            <CheckCircle size={14} weight="bold" />
                            Release Escrow
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onPatchDeal(
                                deal.id,
                                {
                                  action: "REFUND_ESCROW",
                                  notes:
                                    noteVal.trim() ||
                                    "Admin approved escrow refund and restored space inventory.",
                                },
                                `Refunded escrow for ${deal.dealCode}.`
                              )
                            }
                            className="btn-pill-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs disabled:opacity-50"
                          >
                            <ArrowCounterClockwise size={14} weight="bold" />
                            Refund Escrow
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onPatchDeal(
                            deal.id,
                            {
                              action: "ADMIN_CANCEL",
                              notes:
                                noteVal.trim() ||
                                "Admin compliance cancellation.",
                            },
                            `Cancelled deal ${deal.dealCode}.`
                          )
                        }
                        className="pressable inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white disabled:opacity-50"
                      >
                        <Prohibit size={14} weight="bold" />
                        Admin Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
