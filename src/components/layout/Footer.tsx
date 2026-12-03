"use client";

import React from "react";
import Link from "next/link";
import { Compass } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { DICT } from "@/modules/i18n/format";

export function Footer() {
  const { locale } = useApp();

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--bg)] pt-14 pb-6 no-print overflow-hidden">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Clean Directory & Payment Rails Row */}
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-[var(--fg-muted)]">
            <Link href="/explore" className="hover:text-[var(--fg)]">{DICT[locale].nav.explore}</Link>
            <Link href="/map" className="hover:text-[var(--fg)]">{DICT[locale].nav.map}</Link>
            <Link href="/explore?tx=SHARE" className="hover:text-[var(--fg)]">{DICT[locale].nav.share}</Link>
            <Link href="/list" className="hover:text-[var(--fg)]">{DICT[locale].nav.listSpace}</Link>
            <Link href="/how-it-works" className="hover:text-[var(--fg)]">{DICT[locale].nav.how}</Link>
            <Link href="/pricing" className="hover:text-[var(--fg)]">{DICT[locale].nav.pricing}</Link>
            <Link href="/compare" className="hover:text-[var(--fg)]">Comparator</Link>
            <Link href="/dashboard" prefetch={false} className="hover:text-[var(--fg)]">{DICT[locale].nav.dashboard}</Link>
            <Link href="/admin" prefetch={false} className="hover:text-[var(--fg)]">{DICT[locale].nav.admin}</Link>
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
          <p className="text-xs text-[var(--fg-muted)]">
            {locale === "bn"
              ? `© ২০২৬ ${DICT.bn.brand} ${DICT.bn.footer.copyright}`
              : `© 2026 ${DICT.en.brand} Bangladesh Ltd. ${DICT.en.footer.copyright}`}
          </p>
        </div>
      </div>

      {/* Monumental Edge-to-Edge Bleed Wordmark (with clean bottom clearance) */}
      <div
        aria-hidden="true"
        className="mt-8 w-full select-none overflow-hidden px-3 pb-2 text-center font-[family-name:var(--font-display)] text-[clamp(2rem,10.2vw,10.2rem)] font-semibold leading-[0.9] tracking-[-0.04em] text-[var(--fg)]"
      >
        SHAREYOURSPACE
      </div>
    </footer>
  );
}
