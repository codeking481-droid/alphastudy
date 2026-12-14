import React, { useEffect, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

/**
 * Animated count-up for a score reveal. Instant under reduced motion.
 * The final value is what screen readers get (aria-label); the counting
 * digits are decorative.
 *
 * @param {{ value: number, suffix?: string, prefix?: string,
 *           className?: string, duration?: number }} props
 */
export default function ScoreReveal({ value, suffix = "", prefix = "", className, duration = 0.9 }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(reduceMotion ? target : 0);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(target);
      return undefined;
    }
    const controls = animate(0, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
      onComplete: () => setDisplay(target),
    });
    return () => controls.stop();
  }, [target, duration, reduceMotion]);

  return (
    <span className={className} aria-label={`${prefix}${target}${suffix}`}>
      <span aria-hidden="true">{prefix}{display}{suffix}</span>
    </span>
  );
}
