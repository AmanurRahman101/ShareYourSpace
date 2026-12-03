import React from "react";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { spaces } from "@/db/schema";
import { HeroSection } from "@/components/home/HeroSection";
import { CorridorPanSection } from "@/components/home/CorridorPanSection";
import { SearchTriptychSection } from "@/components/home/SearchTriptychSection";
import { FloorSplitterShowcase } from "@/components/home/FloorSplitterShowcase";
import { FeaturedShowcaseSection } from "@/components/home/FeaturedShowcaseSection";
import { DealPipelineSection } from "@/components/home/DealPipelineSection";
import { ScatteredConstellation } from "@/components/home/ScatteredConstellation";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const allSpaces = await db
    .select()
    .from(spaces)
    .orderBy(desc(spaces.viewsCount));

  const activeSpaces = allSpaces.filter((s) => s.status !== "ARCHIVED");
  const verifiedCount = activeSpaces.filter(
    (s) => s.verificationStatus === "VERIFIED"
  ).length;

  const curatedSpaces = activeSpaces.slice(0, 8);

  return (
    <div className="bg-[var(--bg)]">
      {/* 1. Scattered Constellation Hero + Scroll-Scaling Window */}
      <HeroSection
        featuredCount={5}
        verifiedCount={verifiedCount}
        totalCount={activeSpaces.length}
      />

      {/* 2. Warm Taupe 3-Frame Gallery Corridor Stage */}
      <CorridorPanSection />

      {/* 3. Search The Way Your Business Thinks Triptych */}
      <SearchTriptychSection />

      {/* 4. Three-Column Editorial Occupancy & Compliance Breakdown */}
      <FloorSplitterShowcase />

      {/* 5. Preserved 3D MapLibre Corridor Explorer + Curated Gallery Grid */}
      <FeaturedShowcaseSection
        allSpaces={activeSpaces}
        curatedSpaces={curatedSpaces}
        totalCount={activeSpaces.length}
      />

      {/* 6. Soft Stone End-to-End Closing Pipeline + Ecosystem Strip */}
      <DealPipelineSection />

      {/* 7. Closing Constellation Horizon */}
      <section className="relative flex min-h-[54svh] items-center justify-center overflow-hidden bg-[var(--bg)] py-28 lg:py-36">
        <ScatteredConstellation variant="footer" />

        <div className="relative z-10 mx-auto max-w-lg px-4 text-center">
          <p className="text-xs font-medium text-[var(--fg-muted)]">
            Welcome to ShareYourSpace
          </p>
          <div className="mt-5 flex flex-col items-center gap-3">
            <Link
              href="/explore"
              className="btn-pill-primary px-8 py-4 text-base shadow-[var(--shadow-card)]"
            >
              Start exploring spaces
            </Link>
            <Link
              href="/list"
              className="text-xs font-medium text-[var(--fg-muted)] underline underline-offset-4 hover:text-[var(--fg)]"
            >
              Or list your commercial property free
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
