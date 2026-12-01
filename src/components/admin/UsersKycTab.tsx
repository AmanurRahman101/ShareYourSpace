"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle,
  MagnifyingGlass,
  Prohibit,
  SealCheck,
  UserCheck,
  XCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { AdminUserRow } from "./types";

interface UsersKycTabProps {
  users: AdminUserRow[];
  currentAdminId: string;
  busyId: string | null;
  onPatchUser: (
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => Promise<void>;
}

const KYC_FILTERS = ["ALL", "PENDING", "VERIFIED", "REJECTED", "UNSUBMITTED"] as const;

export function UsersKycTab({
  users,
  currentAdminId,
  busyId,
  onPatchUser,
}: UsersKycTabProps) {
  const [query, setQuery] = useState("");
  const [kycFilter, setKycFilter] = useState<string>("ALL");
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (kycFilter !== "ALL" && u.kycStatus !== kycFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.companyName ?? "").toLowerCase().includes(q) ||
        (u.nidNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, query, kycFilter]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users by name, email, company, or NID..."
            aria-label="Search platform users"
            className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {KYC_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setKycFilter(st)}
              className={cn(
                "pressable rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                kycFilter === st
                  ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              KYC: {st}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--fg-muted)]">
          No user accounts match the current KYC search filter.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((u) => {
            const isSelf = u.id === currentAdminId;
            const isBusy = busyId === u.id;
            const noteVal = notesById[u.id] ?? u.kycNotes ?? "";
            return (
              <li key={u.id}>
              <article
                className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: u.avatarColor }}
                      >
                        {u.name.charAt(0)}
                      </span>
                      <span className="text-base font-medium text-[var(--fg)]">
                        {u.name}
                      </span>
                      {isSelf && (
                        <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--fg-muted)]">
                          You
                        </span>
                      )}
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                          u.status === "ACTIVE"
                            ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                            : "bg-[var(--danger-soft)] text-[var(--danger)]"
                        )}
                      >
                        {u.status}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                          u.kycStatus === "VERIFIED"
                            ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                            : u.kycStatus === "REJECTED"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : u.kycStatus === "PENDING"
                            ? "bg-[var(--champagne-soft)] text-[var(--champagne)]"
                            : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                        )}
                      >
                        {u.kycStatus === "VERIFIED" && (
                          <SealCheck size={12} weight="fill" />
                        )}
                        KYC {u.kycStatus}
                      </span>
                    </div>

                    <div className="text-xs text-[var(--fg-muted)]">
                      {u.email} &bull; {u.phone}
                      {u.companyName ? ` • ${u.companyName}` : ""}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-[var(--fg-subtle)]">
                      <span>NID: {u.nidNumber || "Not submitted"}</span>
                      <span>
                        Trade License: {u.tradeLicenseNo || "Not submitted"}
                      </span>
                      <span>
                        Onboarding: {u.onboardingCompleted ? "Completed" : "Pending"}
                      </span>
                    </div>

                    {u.kycNotes && (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--fg-muted)]">
                        <span className="font-medium text-[var(--fg)]">
                          KYC Note:{" "}
                        </span>
                        {u.kycNotes}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Role for ${u.email}`}
                      disabled={isSelf || isBusy}
                      value={u.role}
                      onChange={(e) =>
                        onPatchUser(
                          u.id,
                          { role: e.target.value },
                          `Updated ${u.name} role to ${e.target.value}.`
                        )
                      }
                      className="h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--fg)] disabled:opacity-50"
                    >
                      <option value="BUYER">BUYER</option>
                      <option value="SELLER">SELLER</option>
                      <option value="BROKER">BROKER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>

                    <select
                      aria-label={`Subscription tier for ${u.email}`}
                      disabled={isBusy}
                      value={u.subscriptionTier}
                      onChange={(e) =>
                        onPatchUser(
                          u.id,
                          { subscriptionTier: e.target.value },
                          `Updated ${u.name} plan to ${e.target.value}.`
                        )
                      }
                      className="h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--fg)] disabled:opacity-50"
                    >
                      <option value="FREE">FREE</option>
                      <option value="GROWTH_BROKER">GROWTH BROKER</option>
                      <option value="DEVELOPER_PRO">DEVELOPER PRO</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2.5 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setNotesById((prev) => ({
                        ...prev,
                        [u.id]: e.target.value,
                      }))
                    }
                    placeholder="Add KYC verification note or rejection reason..."
                    aria-label={`KYC note for ${u.email}`}
                    className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg)] focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onPatchUser(
                          u.id,
                          {
                            kycStatus: "VERIFIED",
                            nidVerified: true,
                            kycNotes:
                              noteVal.trim() ||
                              "NID and corporate trade license verified.",
                          },
                          `Approved KYC for ${u.name}.`
                        )
                      }
                      className="btn-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs disabled:opacity-50"
                    >
                      <CheckCircle size={14} weight="bold" />
                      Approve KYC
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onPatchUser(
                          u.id,
                          {
                            kycStatus: "REJECTED",
                            nidVerified: false,
                            kycNotes:
                              noteVal.trim() ||
                              "Identity or trade license document requires resubmission.",
                          },
                          `Rejected KYC for ${u.name}.`
                        )
                      }
                      className="btn-pill-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs disabled:opacity-50"
                    >
                      <XCircle size={14} weight="bold" />
                      Reject KYC
                    </button>

                    {u.status === "ACTIVE" ? (
                      <button
                        type="button"
                        disabled={isSelf || isBusy}
                        onClick={() =>
                          onPatchUser(
                            u.id,
                            { status: "SUSPENDED" },
                            `Suspended ${u.name} and revoked active sessions.`
                          )
                        }
                        className="pressable inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white disabled:opacity-40"
                      >
                        <Prohibit size={14} weight="bold" />
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onPatchUser(
                            u.id,
                            { status: "ACTIVE" },
                            `Reactivated ${u.name}.`
                          )
                        }
                        className="pressable inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--emerald)] bg-[var(--emerald-soft)] px-4 text-xs font-medium text-[var(--emerald)] hover:bg-[var(--emerald)] hover:text-white disabled:opacity-50"
                      >
                        <UserCheck size={14} weight="bold" />
                        Reactivate
                      </button>
                    )}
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
