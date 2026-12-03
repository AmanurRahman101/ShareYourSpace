"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/modules/i18n/format";

const COST_PILLS = [
  { rateBdt: 240, label: "6m Adv · 0 Salami" },
  { rateBdt: 135, label: "Tejgaon Loft · 14.5ft" },
  { rateBdt: 35, label: "Gazipur LEED · 38ft" },
];

export function SearchTriptychSection() {
  const { currency, locale, platformSettings } = useApp();
  const reduce = useReducedMotion();
  const [costIdx, setCostIdx] = useState(0);
  const currentCost = COST_PILLS[costIdx];
  const usdRate = platformSettings.usd_exchange_rate;

  return (
    <section className="bg-[var(--bg)] py-14 lg:py-20">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-5xl">
          Search the way your business thinks.
        </h2>

        <div className="mt-12 grid grid-cols-1 gap-7 md:grid-cols-3">
          {/* Card 1: Warm Terracotta Surface -> By true occupancy cost */}
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center"
          >
            <div className="group relative aspect-[3/3.9] w-full overflow-hidden rounded-[24px] bg-[#9c4230] shadow-[var(--shadow-card)]">
              <img
                src="/images/spaces/retail-dhanmondi-popup.jpg"
                alt="Warm terracotta retail facade in Dhanmondi"
                loading="lazy"
                className="h-full w-full object-cover opacity-55 mix-blend-multiply transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 bg-black/30" />
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <button
                  type="button"
                  onClick={() => setCostIdx((prev) => (prev + 1) % COST_PILLS.length)}
                  className="pressable rounded-full border border-white/40 bg-black/55 px-5 py-2.5 text-sm font-medium text-white backdrop-blur-md [@media(hover:hover)]:hover:bg-black/75"
                >
                  <span className="tabular font-semibold">
                    {formatMoney(currentCost.rateBdt, currency, locale, true, usdRate)}/sqft
                  </span>{" "}
                  &bull; {currentCost.label}
                </button>
                <Link
                  href="/compare"
                  className="mt-3 text-xs font-medium text-white underline underline-offset-4 [@media(hover:hover)]:hover:text-white/85"
                >
                  Compare upfront capital &rarr;
                </Link>
              </div>
            </div>
            <div className="mt-4 text-sm font-medium text-[var(--fg-muted)]">
              By true occupancy cost
            </div>
          </motion.div>

          {/* Card 2: Warm Cream (Light) / Charcoal Stone (Dark) 4-Photo Collage -> By zoning & power */}
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center"
          >
            <Link
              href="/explore?verified=true"
              className="group relative aspect-[3/3.9] w-full overflow-hidden rounded-[24px] border border-[var(--border)] bg-[#efece3] p-5 pb-14 shadow-[var(--shadow-card)] dark:bg-[var(--bg-card)]"
            >
              <div className="grid h-full grid-cols-2 gap-3">
                <div className="overflow-hidden rounded-2xl bg-[var(--bg-elevated)] shadow-sm">
                  <img
                    src="/images/spaces/office-motijheel-hq.jpg"
                    alt="Motijheel corporate plaza"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.03]"
                  />
                </div>
                <div className="mt-5 overflow-hidden rounded-2xl bg-[var(--bg-elevated)] shadow-sm">
                  <img
                    src="/images/spaces/warehouse-gazipur-leed.jpg"
                    alt="Gazipur LEED warehouse"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.03]"
                  />
                </div>
                <div className="-mt-3 overflow-hidden rounded-2xl bg-[var(--bg-elevated)] shadow-sm">
                  <img
                    src="/images/spaces/office-tejgaon-tech.jpg"
                    alt="Tejgaon tech campus"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.03]"
                  />
                </div>
                <div className="overflow-hidden rounded-2xl bg-[var(--bg-elevated)] shadow-sm">
                  <img
                    src="/images/spaces/tower-agrabad-ctg.jpg"
                    alt="Agrabad Chattogram tower"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.03]"
                  />
                </div>
              </div>

              <div className="pointer-events-none absolute inset-x-4 bottom-3.5 flex flex-wrap justify-center gap-1.5">
                <span className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)]/95 px-3 py-1 text-xs font-semibold text-[var(--fg)] shadow-sm backdrop-blur-md">
                  RAJUK Approved
                </span>
                <span className="rounded-full border border-[var(--emerald)]/30 bg-[var(--bg-elevated)]/95 px-3 py-1 text-xs font-semibold text-[var(--emerald)] shadow-sm backdrop-blur-md">
                  Fire NOC &amp; 1,250 KVA
                </span>
              </div>
            </Link>
            <div className="mt-4 text-sm font-medium text-[var(--fg-muted)]">
              By zoning &amp; power
            </div>
          </motion.div>

          {/* Card 3: Moody Tower + Theme-Adaptive UI Dialog -> By shared flex or full floor */}
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center"
          >
            <div className="group relative aspect-[3/3.9] w-full overflow-hidden rounded-[24px] bg-[#161a18] shadow-[var(--shadow-card)]">
              <img
                src="/images/spaces/hero-gulshan-tower.jpg"
                alt="Gulshan Avenue commercial tower"
                loading="lazy"
                className="h-full w-full object-cover opacity-85 transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 flex items-center justify-center p-5">
                <div className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-left text-[var(--fg)] shadow-[var(--shadow-float)]">
                  <div className="text-xs font-medium text-[var(--fg-muted)]">
                    Choose occupancy format
                  </div>
                  <div className="mt-1 text-sm font-medium leading-snug text-[var(--fg)]">
                    Book 12 shared flex desks or lease an entire 12,400 sqft floor.
                  </div>
                  <div className="mt-3.5 flex items-center gap-2">
                    <Link
                      href="/explore?tx=SHARE"
                      className="btn-pill-primary px-3.5 py-1.5 text-xs"
                    >
                      Shared Flex
                    </Link>
                    <Link
                      href="/explore?tx=LEASE"
                      className="btn-pill-secondary px-3.5 py-1.5 text-xs"
                    >
                      Full Lease
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 text-sm font-medium text-[var(--fg-muted)]">
              By shared flex or full floor
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
