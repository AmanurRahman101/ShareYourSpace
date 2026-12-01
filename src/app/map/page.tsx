"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ListBullets } from "@phosphor-icons/react";
import { InteractiveCommercialMap } from "@/components/map/InteractiveCommercialMap";
import type { SpaceCardItem } from "@/components/spaces/SpaceCard";
import { cn } from "@/lib/utils";

const MODES = ["ALL", "LEASE", "RENT", "BUY", "SHARE", "JV"] as const;

export default function MapCommandPage() {
  const [tx, setTx] = useState<string>("ALL");
  const [spaces, setSpaces] = useState<SpaceCardItem[]>([]);

  useEffect(() => {
    const p = new URLSearchParams();
    if (tx !== "ALL") p.set("tx", tx);
    fetch(`/api/spaces?${p.toString()}`)
      .then((r) => r.json())
      .then((d) => setSpaces(d.spaces || []))
      .catch(() => {});
  }, [tx]);

  return (
    <div className="relative h-[calc(100dvh-68px)] w-full overflow-hidden">
      <InteractiveCommercialMap spaces={spaces} initialZoom={11.8} />

      {/* Bottom Floating Transaction Filter Strip */}
      <div className="pointer-events-none absolute inset-x-3 bottom-4 z-10 flex justify-center">
        <div className="cosmos-glass pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5 shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setTx(m)}
              className={cn(
                "pressable shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium sm:px-3.5",
                tx === m
                  ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              {m === "ALL" ? `All (${spaces.length})` : m}
            </button>
          ))}
          <Link
            href="/explore"
            className="pressable ml-0.5 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--border-strong)] sm:ml-1 sm:px-3.5"
          >
            <ListBullets size={14} />
            Split List
          </Link>
        </div>
      </div>
    </div>
  );
}
