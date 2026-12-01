"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";

export function AnimatedValue({
  value,
  formatter,
  className,
}: {
  value: number;
  formatter: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const prevRef = useRef(value);
  const [display, setDisplay] = useState(() => formatter(value));

  useEffect(() => {
    if (reduce) {
      prevRef.current = value;
      setDisplay(formatter(value));
      return;
    }

    const from = prevRef.current;
    prevRef.current = value;

    const controls = animate(from, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(formatter(latest)),
    });

    return () => controls.stop();
  }, [value, formatter, reduce]);

  return <span className={className}>{display}</span>;
}
