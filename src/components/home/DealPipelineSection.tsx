"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  MapTrifold,
  ShieldCheck,
  FileLock,
  Handshake,
  Vault,
  ArrowRight,
  CheckCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const STAGES = [
  {
    id: "discover",
    step: "01",
    short: "Discovery",
    title: "3D Corridor & MRT Discovery",
    icon: MapTrifold,
    detail:
      "Filter by RAJUK/CDA zoning, Fire NOC, substation KVA load, approach road width, and distance to Dhaka Metro Rail MRT Line-6 stations on a live 3D map.",
    metric: "Zero duplicate broker spam",
    ledger: [
      "MapLibre 3D building heights & MRT-6 vector route",
      "Real KVA substation & approach road filters",
      "Side-by-side 4-space underwriting comparator",
    ],
  },
  {
    id: "audit",
    step: "02",
    short: "RAJUK Audit",
    title: "Physical & Compliance Verification",
    icon: ShieldCheck,
    detail:
      "Field engineers verify laser floor area, generator backup load, RAJUK commercial occupancy, and Fire Service NOC so corporate tenants never face municipal sealing.",
    metric: "Laser sqft + title check",
    ledger: [
      "RAJUK / CDA / BEPZA commercial zoning audit",
      "Fire Service & Civil Defence NOC verification",
      "DIFE & RSC industrial factory compliance",
    ],
  },
  {
    id: "nda",
    step: "03",
    short: "NDA Vault",
    title: "1-Click Digital NDA Vault",
    icon: FileLock,
    detail:
      "Serious buyers and multinational tenants sign a binding digital NDA inside the Deal Room to unlock Khatian mutation papers, CAD floorplates, and RSC dossiers.",
    metric: "Instant access, zero paper delay",
    ledger: [
      "Timestamped signer identity & company log",
      "Instant access to CS/SA/RS/BS Mutation files",
      "CAD floorplates & MEP technical schedules",
    ],
  },
  {
    id: "loi",
    step: "04",
    short: "Digital LOI",
    title: "Structured Digital LOI & Counter",
    icon: Handshake,
    detail:
      "Submit exact commercial offers specifying BDT/sqft, advance months, rent-free fit-out days, and escalation clauses. Landlords counter or accept in one click.",
    metric: "Full negotiation ledger",
    ledger: [
      "Proposed BDT/sqft, advance months & fit-out grace",
      "Direct Landlord counter-offer & 1-click acceptance",
      "Permanent Deal Room negotiation transcript",
    ],
  },
  {
    id: "escrow",
    step: "05",
    short: "Escrow",
    title: "bKash, SSLCommerz & RTGS Escrow",
    icon: Vault,
    detail:
      "Lock space exclusivity with a refundable holding token or instant-book shared flex suites. Funds release only when handover conditions clear.",
    metric: "100% refundable if title fails",
    ledger: [
      "Instant bKash, Nagad, Visa/Mastercard & RTGS",
      "Automatic space status & shared-sqft deduction",
      "Printable deal closing receipt & OM dossier",
    ],
  },
];

const ECOSYSTEM_TRUST = [
  "RAJUK Zoning",
  "CDA Chattogram",
  "LEED Certified",
  "MRT-6 Transit",
  "SSLCommerz",
  "bKash",
  "Nagad",
  "Bank RTGS",
];

export function DealPipelineSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const reduce = useReducedMotion();
  const current = STAGES[activeIdx];
  const ActiveIcon = current.icon;

  return (
    <section className="bg-[var(--bg)] py-14 lg:py-20">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-5xl">
            From first map pin to closed deed.
          </h2>
          <p className="mt-3 text-sm text-[var(--fg-muted)] sm:text-base">
            One controlled commercial workflow from discovery and NDA vetting to escrow closing.
          </p>
        </div>

        {/* Soft Stone Studio Pipeline Container */}
        <div className="mt-10 rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-5 sm:p-8 lg:p-10">
          {/* Horizontal Stepper Pill Bar */}
          <div
            role="tablist"
            aria-label="Deal workflow stages"
            className="flex flex-wrap items-center justify-center gap-2 border-b border-[var(--border)] pb-6"
          >
            {STAGES.map((stage, i) => {
              const isActive = i === activeIdx;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIdx(i)}
                  className={cn(
                    "pressable rounded-full px-4 py-2 text-xs font-medium transition-colors sm:text-[13px]",
                    isActive
                      ? "bg-[var(--cta)] text-[var(--cta-fg)] shadow-sm"
                      : "bg-[var(--bg-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  )}
                >
                  <span className="tabular mr-1.5 opacity-75">{stage.step}</span>
                  {stage.short}
                </button>
              );
            })}
          </div>

          {/* Crisp Compositor-Only Active Stage Panel */}
          <div className="pt-8">
            <AnimatePresence mode="sync">
              <motion.div
                key={current.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
              >
                <div className="lg:col-span-7">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--emerald-soft)] text-[var(--emerald)]">
                    <ActiveIcon size={22} weight="duotone" />
                  </div>
                  <h3 className="mt-4 text-2xl font-medium text-[var(--fg)] sm:text-3xl">
                    {current.title}
                  </h3>
                  <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
                    {current.detail}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      href="/auth"
                      className="btn-pill-primary px-5 py-2.5 text-xs font-medium"
                    >
                      <span>Try Live Deal Room</span>
                      <ArrowRight size={14} weight="bold" />
                    </Link>
                    <span className="rounded-full bg-[var(--champagne-soft)] px-3.5 py-1.5 text-xs font-medium text-[var(--champagne)]">
                      {current.metric}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 lg:col-span-5">
                  {current.ledger.map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm text-[var(--fg)]">
                      <CheckCircle
                        size={17}
                        weight="fill"
                        className="mt-0.5 shrink-0 text-[var(--emerald)]"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Quiet Monochrome Ecosystem Trust Row */}
        <div className="mt-16 text-center">
          <p className="text-xs font-medium text-[var(--fg-muted)]">
            Trusted infrastructure for Bangladesh&apos;s commercial teams
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-medium text-[var(--fg-muted)]">
            {ECOSYSTEM_TRUST.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
