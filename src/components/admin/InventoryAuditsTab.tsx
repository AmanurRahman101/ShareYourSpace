"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CaretDown,
  CheckCircle,
  Fire,
  MagnifyingGlass,
  SealCheck,
  XCircle,
} from "@phosphor-icons/react";
import { formatStatusLabel } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";
import type { AdminSpaceRow } from "./types";

interface InventoryAuditsTabProps {
  spaces: AdminSpaceRow[];
  busyId: string | null;
  onPatchSpace: (
    spaceId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => Promise<void>;
}

const VERIF_FILTERS = [
  "ALL",
  "PENDING_AUDIT",
  "VERIFIED",
  "REJECTED",
  "UNVERIFIED",
] as const;

export function InventoryAuditsTab({
  spaces,
  busyId,
  onPatchSpace,
}: InventoryAuditsTabProps) {
  const [query, setQuery] = useState("");
  const [verifFilter, setVerifFilter] = useState<string>("ALL");
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return spaces.filter((s) => {
      if (verifFilter !== "ALL" && s.verificationStatus !== verifFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }, [spaces, query, verifFilter]);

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
            placeholder="Filter spaces by title, zone, or city..."
            aria-label="Filter commercial spaces"
            className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {VERIF_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={verifFilter === status}
              onClick={() => setVerifFilter(status)}
              className={cn(
                "pressable rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                verifFilter === status
                  ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              {status === "ALL" ? "All" : formatStatusLabel(status)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--fg-muted)]">
          No commercial listings match the current audit filter.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((sp) => {
            const isBusy = busyId === sp.id;
            const draftNote = notesById[sp.id] ?? "";
            return (
              <li key={sp.id}>
                <article
                  className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/spaces/${sp.slug}`}
                          className="inline-flex items-center gap-1 text-base font-medium text-[var(--fg)] hover:underline"
                        >
                          <span>{sp.title}</span>
                          <ArrowUpRight size={14} />
                        </Link>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                            sp.verificationStatus === "VERIFIED"
                              ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                              : sp.verificationStatus === "REJECTED"
                              ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                              : sp.verificationStatus === "PENDING_AUDIT"
                              ? "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                              : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                          )}
                        >
                          {sp.verificationStatus === "VERIFIED" && (
                            <SealCheck size={12} weight="fill" />
                          )}
                          {formatStatusLabel(sp.verificationStatus)}
                        </span>
                        {sp.fireNocVerified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--emerald)]">
                            <Fire size={12} weight="fill" />
                            Fire NOC
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[var(--fg-muted)]">
                        {sp.zone}, {sp.city} &bull; {sp.transactionType} &bull;{" "}
                        {sp.category} &bull; Grade {sp.buildingGrade} &bull;{" "}
                        {sp.powerLoadKva} KVA
                      </div>

                      {sp.verificationNotes && (
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--fg-muted)]">
                          <span className="font-medium text-[var(--fg)]">
                            Last Review Note:{" "}
                          </span>
                          {sp.verificationNotes}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative inline-flex items-center">
                        <select
                          aria-label={`Boost tier for ${sp.title}`}
                          disabled={isBusy}
                          value={sp.boostTier}
                          onChange={(e) =>
                            onPatchSpace(
                              sp.id,
                              { boostTier: e.target.value },
                              `Updated ${sp.title} boost tier to ${e.target.value}.`
                            )
                          }
                          className="h-10 appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-3.5 pr-8 text-xs font-medium leading-none text-[var(--fg)]"
                        >
                          <option value="STANDARD">Standard</option>
                          <option value="FEATURED">Featured</option>
                          <option value="SIGNATURE">Signature</option>
                        </select>
                        <CaretDown
                          size={11}
                          weight="bold"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                        />
                      </div>

                      <div className="relative inline-flex items-center">
                        <select
                          aria-label={`Listing status for ${sp.title}`}
                          disabled={isBusy}
                          value={sp.status}
                          onChange={(e) =>
                            onPatchSpace(
                              sp.id,
                              { status: e.target.value },
                              `Updated ${sp.title} status to ${e.target.value}.`
                            )
                          }
                          className="h-10 appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-3.5 pr-8 text-xs font-medium leading-none text-[var(--fg)]"
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="UNDER_OFFER">Under Offer</option>
                          <option value="LEASED">Leased</option>
                          <option value="SOLD">Sold</option>
                          <option value="ARCHIVED">Archived</option>
                        </select>
                        <CaretDown
                          size={11}
                          weight="bold"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2.5 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [sp.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        sp.verificationNotes
                          ? "Enter new audit note to replace previous..."
                          : "Add audit note or rejection reason..."
                      }
                      aria-label={`Audit review note for ${sp.title}`}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onPatchSpace(
                            sp.id,
                            { fireSafetyCertified: !sp.fireNocVerified },
                            `${!sp.fireNocVerified ? "Certified" : "Cleared"} Fire NOC for ${sp.title}.`
                          )
                        }
                        className="btn-pill-secondary h-9 px-3.5 text-xs"
                      >
                        {sp.fireNocVerified ? "Revoke Fire NOC" : "Certify Fire NOC"}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onPatchSpace(
                            sp.id,
                            {
                              verificationStatus: "VERIFIED",
                              fireSafetyCertified: true,
                              verificationNotes:
                                draftNote.trim() ||
                                sp.verificationNotes ||
                                "RAJUK zoning, deeds, and physical dimensions verified.",
                            },
                            `Approved audit for ${sp.title}.`
                          )
                        }
                        className="btn-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs disabled:opacity-50"
                      >
                        <CheckCircle size={14} weight="bold" />
                        Approve
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onPatchSpace(
                            sp.id,
                            {
                              verificationStatus: "REJECTED",
                              verificationNotes:
                                draftNote.trim() ||
                                sp.verificationNotes ||
                                "Compliance documentation incomplete; please resubmit updated RAJUK/Fire NOC records.",
                            },
                            `Rejected audit for ${sp.title}.`
                          )
                        }
                        className="pressable inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white disabled:opacity-50"
                      >
                        <XCircle size={14} weight="bold" />
                        Reject
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
