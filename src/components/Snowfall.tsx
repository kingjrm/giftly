"use client";

import type { CSSProperties } from "react";

type Flake = {
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
  color: string;
};

const FLAKES: Flake[] = [
  { left: "4%", size: 12, duration: "13s", delay: "-2s", drift: "26px", opacity: 0.45, color: "#D4A037" },
  { left: "11%", size: 16, duration: "16s", delay: "-7s", drift: "-20px", opacity: 0.35, color: "#165B33" },
  { left: "19%", size: 10, duration: "11s", delay: "-4s", drift: "18px", opacity: 0.4, color: "#C42B2B" },
  { left: "27%", size: 14, duration: "15s", delay: "-11s", drift: "-28px", opacity: 0.3, color: "#D4A037" },
  { left: "36%", size: 11, duration: "12s", delay: "-5s", drift: "22px", opacity: 0.35, color: "#165B33" },
  { left: "45%", size: 15, duration: "17s", delay: "-9s", drift: "-18px", opacity: 0.35, color: "#D4A037" },
  { left: "54%", size: 10, duration: "10s", delay: "-3s", drift: "24px", opacity: 0.4, color: "#C42B2B" },
  { left: "63%", size: 16, duration: "14s", delay: "-10s", drift: "-26px", opacity: 0.32, color: "#165B33" },
  { left: "72%", size: 12, duration: "13s", delay: "-6s", drift: "20px", opacity: 0.42, color: "#D4A037" },
  { left: "81%", size: 14, duration: "16s", delay: "-1s", drift: "-22px", opacity: 0.34, color: "#C42B2B" },
  { left: "89%", size: 11, duration: "11.5s", delay: "-8s", drift: "18px", opacity: 0.38, color: "#165B33" },
  { left: "95%", size: 15, duration: "15.5s", delay: "-4.5s", drift: "-24px", opacity: 0.36, color: "#D4A037" },
];

export function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {FLAKES.map((flake, index) => {
        const style = {
          left: flake.left,
          fontSize: `${flake.size}px`,
          color: flake.color,
          "--flake-duration": flake.duration,
          "--flake-delay": flake.delay,
          "--flake-drift": flake.drift,
          "--flake-opacity": flake.opacity,
        } as CSSProperties;

        return (
          <span key={index} className="snowflake" style={style}>
            ❄
          </span>
        );
      })}
    </div>
  );
}
