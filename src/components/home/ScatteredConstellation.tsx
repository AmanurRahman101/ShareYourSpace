"use client";

import React, { useEffect } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";

interface TileDef {
  id: string;
  src: string;
  top: string;
  left: string;
  mTop?: string;
  mLeft?: string;
  w: string;
  aspect: string;
  rotate: number;
  depth: number;
  opacity: number;
  mobileShow?: boolean;
}

const HERO_TILES: TileDef[] = [
  // Left outer arc (6 unique architectural images, no duplicates)
  { id: "h1", src: "/images/spaces/hero-gulshan-tower.jpg", top: "8%", left: "3%", mTop: "4%", mLeft: "-2%", w: "80px", aspect: "aspect-[4/5]", rotate: -7, depth: 18, opacity: 0.92, mobileShow: true },
  { id: "h2", src: "/images/spaces/office-banani-penthouse.jpg", top: "17%", left: "15%", w: "70px", aspect: "aspect-square", rotate: 6, depth: -12, opacity: 0.88 },
  { id: "h3", src: "/images/spaces/retail-banani-flagship.jpg", top: "36%", left: "4%", w: "86px", aspect: "aspect-[4/5]", rotate: 4, depth: 14, opacity: 0.92 },
  { id: "h4", src: "/images/spaces/coworking-gulshan-flex.jpg", top: "48%", left: "16%", w: "68px", aspect: "aspect-[5/4]", rotate: -6, depth: -15, opacity: 0.84 },
  { id: "h5", src: "/images/spaces/office-motijheel-hq.jpg", top: "68%", left: "5%", mTop: "82%", mLeft: "-2%", w: "82px", aspect: "aspect-[4/5]", rotate: -8, depth: 16, opacity: 0.88, mobileShow: true },
  { id: "h6", src: "/images/spaces/warehouse-gazipur-leed.jpg", top: "74%", left: "18%", w: "68px", aspect: "aspect-[4/3]", rotate: 7, depth: -12, opacity: 0.8 },

  // Right outer arc (6 unique architectural images, zero overlap with hero text)
  { id: "h7", src: "/images/spaces/office-uttara-suite.jpg", top: "8%", left: "81%", mTop: "4%", mLeft: "84%", w: "74px", aspect: "aspect-[4/5]", rotate: 7, depth: -16, opacity: 0.9, mobileShow: true },
  { id: "h8", src: "/images/spaces/warehouse-narayanganj.jpg", top: "16%", left: "91%", w: "80px", aspect: "aspect-square", rotate: -6, depth: 15, opacity: 0.88 },
  { id: "h9", src: "/images/spaces/office-tejgaon-tech.jpg", top: "38%", left: "78%", w: "68px", aspect: "aspect-[4/5]", rotate: -8, depth: 12, opacity: 0.84 },
  { id: "h10", src: "/images/spaces/retail-dhanmondi-popup.jpg", top: "42%", left: "90%", w: "84px", aspect: "aspect-[4/5]", rotate: 5, depth: -18, opacity: 0.92 },
  { id: "h11", src: "/images/spaces/land-purbachal-cbd.jpg", top: "68%", left: "81%", w: "76px", aspect: "aspect-square", rotate: 6, depth: 14, opacity: 0.86 },
  { id: "h12", src: "/images/spaces/tower-agrabad-ctg.jpg", top: "73%", left: "91%", mTop: "82%", mLeft: "84%", w: "78px", aspect: "aspect-[4/5]", rotate: -5, depth: -12, opacity: 0.86, mobileShow: true },
];

const FOOTER_TILES: TileDef[] = [
  { id: "f1", src: "/images/spaces/hero-gulshan-tower.jpg", top: "12%", left: "3%", mTop: "4%", mLeft: "-2%", w: "74px", aspect: "aspect-[4/5]", rotate: -7, depth: 14, opacity: 0.9, mobileShow: true },
  { id: "f2", src: "/images/spaces/office-banani-penthouse.jpg", top: "24%", left: "16%", w: "66px", aspect: "aspect-square", rotate: 6, depth: -12, opacity: 0.84 },
  { id: "f3", src: "/images/spaces/retail-dhanmondi-popup.jpg", top: "56%", left: "5%", mTop: "78%", mLeft: "-2%", w: "82px", aspect: "aspect-[4/3]", rotate: 5, depth: 16, opacity: 0.88, mobileShow: true },
  { id: "f4", src: "/images/spaces/coworking-gulshan-flex.jpg", top: "68%", left: "18%", w: "64px", aspect: "aspect-[4/5]", rotate: -8, depth: -10, opacity: 0.8 },
  { id: "f5", src: "/images/spaces/office-motijheel-hq.jpg", top: "14%", left: "26%", w: "58px", aspect: "aspect-square", rotate: -4, depth: 10, opacity: 0.78 },
  { id: "f6", src: "/images/spaces/warehouse-gazipur-leed.jpg", top: "16%", left: "70%", w: "60px", aspect: "aspect-[4/3]", rotate: 5, depth: -11, opacity: 0.78 },
  { id: "f7", src: "/images/spaces/retail-banani-flagship.jpg", top: "14%", left: "81%", mTop: "4%", mLeft: "84%", w: "74px", aspect: "aspect-[4/5]", rotate: 8, depth: 16, opacity: 0.9, mobileShow: true },
  { id: "f8", src: "/images/spaces/office-uttara-suite.jpg", top: "26%", left: "91%", w: "68px", aspect: "aspect-square", rotate: -6, depth: -15, opacity: 0.86 },
  { id: "f9", src: "/images/spaces/tower-agrabad-ctg.jpg", top: "58%", left: "80%", w: "76px", aspect: "aspect-[4/5]", rotate: -7, depth: 14, opacity: 0.84 },
  { id: "f10", src: "/images/spaces/land-purbachal-cbd.jpg", top: "66%", left: "90%", mTop: "78%", mLeft: "84%", w: "80px", aspect: "aspect-[4/3]", rotate: 6, depth: -14, opacity: 0.88, mobileShow: true },
];

function ParallaxTile({
  tile,
  index,
  springX,
  springY,
  reduce,
}: {
  tile: TileDef;
  index: number;
  springX: MotionValue<number>;
  springY: MotionValue<number>;
  reduce: boolean | null;
}) {
  const x = useTransform(springX, (v) => v * tile.depth);
  const y = useTransform(springY, (v) => v * tile.depth);

  return (
    <motion.div
      initial={reduce ? false : { opacity: Math.min(1, tile.opacity * 0.9), scale: 0.97 }}
      animate={{ opacity: tile.opacity, scale: 1 }}
      transition={{
        duration: 0.5,
        delay: Math.min(index * 0.02, 0.24),
        ease: [0.22, 1, 0.36, 1],
      }}
      style={
        {
          "--t-top": tile.top,
          "--t-left": tile.left,
          "--m-top": tile.mTop ?? tile.top,
          "--m-left": tile.mLeft ?? tile.left,
          width: tile.w,
          x: reduce ? 0 : x,
          y: reduce ? 0 : y,
        } as React.CSSProperties
      }
      className={cn(
        "pointer-events-none absolute select-none [top:var(--m-top)] [left:var(--m-left)] md:[top:var(--t-top)] md:[left:var(--t-left)]",
        tile.mobileShow ? "block scale-[0.72] sm:scale-90 md:scale-100" : "hidden md:block"
      )}
    >
      <div
        style={{ transform: `rotate(${tile.rotate}deg)` }}
        className={cn(
          "overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] shadow-[0_14px_32px_-12px_rgba(17,17,17,0.22)]",
          tile.aspect
        )}
      >
        <img
          src={tile.src}
          alt=""
          loading="lazy"
          aria-hidden="true"
          className="h-full w-full object-cover"
        />
      </div>
    </motion.div>
  );
}

export function ScatteredConstellation({
  variant = "hero",
}: {
  variant?: "hero" | "footer";
}) {
  const reduce = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 70, damping: 22 });
  const springY = useSpring(pointerY, { stiffness: 70, damping: 22 });

  useEffect(() => {
    if (reduce) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerX.set((e.clientX / window.innerWidth - 0.5) * 2);
      pointerY.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [pointerX, pointerY, reduce]);

  const tiles = variant === "hero" ? HERO_TILES : FOOTER_TILES;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {tiles.map((tile, idx) => (
        <ParallaxTile
          key={tile.id}
          tile={tile}
          index={idx}
          springX={springX}
          springY={springY}
          reduce={reduce}
        />
      ))}

      {/* Soft dissolving gallery fades so peripheral thumbnails melt cleanly into canvas */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[var(--bg)]/60 to-transparent" />
    </div>
  );
}
