"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { Aperture, ArrowUpRight, SealCheck } from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { ScatteredConstellation } from "@/components/home/ScatteredConstellation";
import { MagneticWrap } from "@/components/motion/MagneticWrap";
import { DICT, formatMoney } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

const SHOWCASE_CHAPTERS = [
  {
    id: "gulshan",
    slug: "gulshan-avenue-glass-crest-tower-floor-14",
    title: "Glass Crest Tower, Level 14",
    location: "Gulshan Avenue, Dhaka",
    image: "/images/spaces/hero-gulshan-tower.jpg",
    rateBdt: 240,
    rateSuffix: "/sqft",
    tag: "Grade-A+ Corporate",
  },
  {
    id: "banani-retail",
    slug: "banani-road-11-double-height-flagship-showroom",
    title: "Banani Road 11 Corner Flagship",
    location: "Block E, Banani, Dhaka",
    image: "/images/spaces/retail-banani-flagship.jpg",
    rateBdt: 1520000,
    rateSuffix: "/mo",
    tag: "Luxury Retail",
  },
  {
    id: "banani-penthouse",
    slug: "banani-kemal-atatuk-executive-penthouse-suite",
    title: "Kemal Ataturk Executive Penthouse",
    location: "Banani Lakefront, Dhaka",
    image: "/images/spaces/office-banani-penthouse.jpg",
    rateBdt: 190,
    rateSuffix: "/sqft",
    tag: "Turnkey HQ",
  },
];

export function HeroSection({
  featuredCount,
  verifiedCount,
  totalCount,
}: {
  featuredCount: number;
  verifiedCount: number;
  totalCount: number;
}) {
  const { locale, currency, platformSettings } = useApp();
  const reduceMotion = useReducedMotion();
  const windowWrapRef = useRef<HTMLDivElement>(null);
  const usdRate = platformSettings.usd_exchange_rate;

  const [chapterIdx, setChapterIdx] = useState(0);

  const { scrollYProgress } = useScroll({
    target: windowWrapRef,
    offset: ["start end", "center center"],
  });
  const windowScale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => {
      setChapterIdx((prev) => (prev + 1) % SHOWCASE_CHAPTERS.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  const active = SHOWCASE_CHAPTERS[chapterIdx];

  return (
    <section className="relative bg-[var(--bg)] pb-12 lg:pb-16">
      {/* Part 1A: Scattered Constellation Sanctuary */}
      <div className="relative flex min-h-[68svh] items-center justify-center overflow-hidden px-4 py-20 sm:min-h-[72svh] sm:px-6 sm:py-20 lg:px-8">
        <ScatteredConstellation variant="hero" />

        <div className="relative z-10 mx-auto max-w-[660px] text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)]">
            {DICT[locale].brand}
          </div>

          <h1 className="mt-3 text-[2.65rem] font-normal leading-[1.06] tracking-[-0.038em] text-[var(--fg)] sm:text-6xl lg:text-[4.5rem]">
            {locale === "bn" ? (
              <>
                <span className="block">বাণিজ্যের জন্য</span>
                <span className="block">আপনার স্পেস।</span>
              </>
            ) : (
              <>
                <span className="block">Your space</span>
                <span className="block">for commerce.</span>
              </>
            )}
          </h1>

          <p className="mx-auto mt-5 max-w-[46ch] text-base leading-relaxed text-[var(--fg-muted)]">
            {locale === "bn"
              ? "রাজউক যাচাইকৃত অফিস, শোরুম, ওয়্যারহাউস এবং শেয়ার্ড ফ্লোর খুঁজুন ও চূড়ান্ত করুন।"
              : "Discover, share, lease, or acquire RAJUK-verified offices, flagship retail, and LEED warehouses across Bangladesh."}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <MagneticWrap strength={0.14}>
              <Link
                href="/explore"
                className="btn-pill-primary px-6 py-3 text-sm"
              >
                {DICT[locale].hero.searchCta}
              </Link>
            </MagneticWrap>
            <Link
              href="/list"
              className="btn-pill-secondary px-6 py-3 text-sm"
            >
              {DICT[locale].hero.secondaryCta}
            </Link>
          </div>
        </div>
      </div>

      {/* Part 1B: Scroll-Scaling Centerpiece Window */}
      <div ref={windowWrapRef} className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
        <p className="mb-4 text-center text-xs font-medium text-[var(--fg-muted)]">
          {verifiedCount} verified commercial architectures ({totalCount} active spaces) across {featuredCount} Bangladesh corridors
        </p>

        <motion.div
          style={reduceMotion ? undefined : { scale: windowScale }}
          className="relative mx-auto overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-float)]"
        >
          <div className="relative aspect-[16/9.5] w-full overflow-hidden">
            <AnimatePresence mode="sync">
              <motion.div
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0"
              >
                <img
                  src={active.image}
                  alt={`${active.title} in ${active.location}`}
                  className={cn(
                    "h-full w-full object-cover",
                    !reduceMotion && "animate-ken-burns"
                  )}
                />
              </motion.div>
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

            {/* Central Interactive Geometric Aperture Emblem (cycles reel) */}
            <button
              type="button"
              onClick={() => setChapterIdx((prev) => (prev + 1) % SHOWCASE_CHAPTERS.length)}
              aria-label="Cycle featured architectural space"
              title="Next architectural spotlight"
              className="pressable group absolute left-1/2 top-[38%] z-10 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-[#111111] shadow-2xl backdrop-blur-md transition-[transform,background-color] duration-200 [@media(hover:hover)]:hover:bg-white sm:top-1/2 sm:h-16 sm:w-16"
            >
              <Aperture
                size={26}
                weight="duotone"
                className="transition-transform duration-300 [@media(hover:hover)]:group-hover:rotate-90 sm:scale-125"
              />
            </button>

            {/* Bottom Caption Bar inside Showcase */}
            <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 sm:bottom-4 sm:left-4 sm:right-4 sm:gap-3">
              <Link
                href={`/spaces/${active.slug}`}
                className="cosmos-glass pressable inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1.5 text-xs text-[var(--fg)] sm:gap-3 sm:px-4 sm:py-2"
              >
                <SealCheck size={14} weight="fill" className="shrink-0 text-[var(--emerald)]" />
                <span className="truncate font-medium">{active.title}</span>
                <span className="tabular shrink-0 font-semibold text-[var(--emerald)]">
                  {formatMoney(active.rateBdt, currency, locale, true, usdRate)}
                  {active.rateSuffix}
                </span>
                <ArrowUpRight size={13} weight="bold" className="shrink-0" />
              </Link>

              <div className="flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-0.5 backdrop-blur-md">
                {SHOWCASE_CHAPTERS.map((chap, idx) => (
                  <button
                    key={chap.id}
                    type="button"
                    aria-label={`View ${chap.title}`}
                    onClick={() => setChapterIdx(idx)}
                    className="flex h-8 items-center justify-center px-1"
                  >
                    <span
                      className={cn(
                        "h-1.5 w-5 origin-center rounded-full transition-[transform,opacity,background-color] duration-200",
                        idx === chapterIdx
                          ? "scale-x-100 bg-white opacity-100"
                          : "scale-x-[0.3] bg-white/50 opacity-75 [@media(hover:hover)]:hover:opacity-100"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
