"use client";

import React from "react";
import Link from "next/link";
import { Compass } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { DICT } from "@/modules/i18n/format";

export function Footer() {
  const { locale } = useApp();

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--bg)] pt-14 pb-4 no-print overflow-hidden">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Clean Directory & Payment Rails Row */}
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-[var(--fg-muted)]">
            <Link href="/explore" className="hover:text-[var(--fg)]">Explore</Link>
            <Link href="/map" className="hover:text-[var(--fg)]">3D Map</Link>
            <Link href="/explore?tx=SHARE" className="hover:text-[var(--fg)]">Flex &amp; Share</Link>
            <Link href="/list" className="hover:text-[var(--fg)]">List Space</Link>
            <Link href="/how-it-works" className="hover:text-[var(--fg)]">RAJUK Audit</Link>
            <Link href="/pricing" className="hover:text-[var(--fg)]">Pricing</Link>
            <Link href="/compare" className="hover:text-[var(--fg)]">Comparator</Link>
            <Link href="/dashboard" prefetch={false} className="hover:text-[var(--fg)]">Deal Rooms</Link>
            <Link href="/admin" prefetch={false} className="hover:text-[var(--fg)]">Admin</Link>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--fg-muted)]">
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1">bKash</span>
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1">Nagad</span>
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1">SSLCommerz</span>
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1">Bank RTGS</span>
          </div>
        </div>

        {/* Centered Subtle Emblem & Legal Caption */}
        <div className="mt-10 flex flex-col items-center justify-center gap-2 text-center">
          <Compass size={20} weight="duotone" className="text-[var(--fg)]" />
          <p className="text-xs text-[var(--fg-subtle)]">
            &copy; 2026 {DICT[locale].brand} Bangladesh Ltd. Dhaka, Chattogram, Gazipur &amp; Sylhet.
          </p>
        </div>
      </div>

      {/* Monumental Edge-to-Edge Bleed Wordmark */}
      <div
        aria-hidden="true"
        className="mt-8 w-full select-none overflow-hidden px-2 text-center font-[family-name:var(--font-display)] text-[clamp(2.35rem,11.1vw,10.8rem)] font-semibold leading-[0.82] tracking-[-0.055em] text-[var(--fg)]"
      >
        SHAREYOURSPACE
      </div>
    </footer>
  );
}
