"use client";

import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "@phosphor-icons/react";
import { SpaceCard, type SpaceCardItem } from "@/components/spaces/SpaceCard";

const InteractiveCommercialMap = dynamic(
  () =>
    import("@/components/map/InteractiveCommercialMap").then(
      (mod) => mod.InteractiveCommercialMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-[20px] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--fg-muted)]">
        Loading live 3D Dhaka corridor map…
      </div>
    ),
  }
);

export function FeaturedShowcaseSection({
  allSpaces,
  curatedSpaces,
  totalCount,
}: {
  allSpaces: SpaceCardItem[];
  curatedSpaces: SpaceCardItem[];
  totalCount: number;
}) {
  const reduce = useReducedMotion();

  return (
    <section className="bg-[var(--bg)] py-14 lg:py-20">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Preserved & Elevated 3D Map Showcase */}
        <motion.div
          initial={reduce ? false : { opacity: 0.2, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <h2 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-5xl">
            Explore every corridor in 3D.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            Tilt extruded commercial towers, trace Dhaka Metro MRT Line-6 stations, and inspect verified price pins live.
          </p>
        </motion.div>

        <div className="mt-10 rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-2.5 shadow-[var(--shadow-card)] sm:p-4">
          <div className="h-[460px] w-full overflow-hidden rounded-[20px] sm:h-[540px]">
            <InteractiveCommercialMap
              spaces={allSpaces}
              initialZoom={11.7}
              allowScrollZoom={false}
            />
          </div>
        </div>

        {/* Curated Gallery Space Grid */}
        <div className="mt-20">
          <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
            <div>
              <h2 className="text-2xl font-normal tracking-[-0.032em] text-[var(--fg)] sm:text-4xl">
                Curated spaces available now.
              </h2>
              <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
                Audited offices, high-street showrooms, shared flex studios, and LEED logistics hubs.
              </p>
            </div>
            <Link
              href="/explore"
              className="btn-pill-primary shrink-0 px-5 py-2.5 text-xs font-medium"
            >
              <span>Browse all {totalCount} spaces</span>
              <ArrowRight size={14} weight="bold" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {curatedSpaces.map((sp, i) => (
              <motion.div
                key={sp.id}
                initial={reduce ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{
                  duration: 0.5,
                  delay: Math.min(i * 0.05, 0.25),
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <SpaceCard space={sp} />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
