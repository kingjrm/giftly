"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

type FestiveGiftProps = {
  size?: "sm" | "md" | "lg";
  shaking?: boolean;
  opened?: boolean;
};

export function FestiveGift({ size = "md", shaking = false, opened = false }: FestiveGiftProps) {
  const scale = size === "sm" ? 0.72 : size === "lg" ? 1.15 : 0.92;

  return (
    <motion.div
      className="relative flex items-center justify-center select-none"
      style={{ width: 140 * scale, height: 140 * scale }}
      animate={
        shaking
          ? { rotate: [-4, 4, -4, 4, 0], scale: [1, 1.06, 1, 1.06, 1] }
          : { y: [0, -5, 0] }
      }
      transition={
        shaking
          ? { duration: 0.7, repeat: Infinity, ease: "easeInOut" }
          : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
      }
    >
      {/* Warm glow behind gift */}
      <motion.div
        className="absolute inset-2 rounded-full bg-gold/25 blur-xl"
        animate={{ scale: [0.95, 1.12, 0.95], opacity: [0.55, 0.85, 0.55] }}
        transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
      />

      <svg
        viewBox="0 0 120 120"
        className="relative z-10 h-full w-full drop-shadow-md"
        aria-hidden="true"
      >
        {/* Soft shadow */}
        <ellipse cx="60" cy="106" rx="34" ry="6" fill="rgba(14,63,35,0.12)" />

        {/* Gift box base */}
        <rect x="24" y="48" width="72" height="54" rx="10" fill="#C42B2B" />
        <rect x="24" y="48" width="72" height="10" fill="#9B1D1D" opacity="0.35" />
        {/* Vertical gold ribbon */}
        <rect x="53" y="48" width="14" height="54" fill="#E6B84C" />
        <rect x="53" y="48" width="4" height="54" fill="#F5D37A" opacity="0.6" />

        {/* Animated Lid */}
        <motion.g
          animate={
            opened
              ? { y: -20, rotate: -14, x: -6 }
              : shaking
                ? { y: [0, -4, 0], rotate: [0, 2, -2, 0] }
                : { y: 0, rotate: 0, x: 0 }
          }
          transition={{ type: "spring", stiffness: 220, damping: 16 }}
          style={{ originX: "24px", originY: "42px" }}
        >
          {/* Lid box */}
          <rect x="18" y="34" width="84" height="18" rx="6" fill="#D93838" />
          <rect x="52" y="34" width="16" height="18" fill="#E6B84C" />
          {/* Bow loops */}
          <path
            d="M60 34 C44 14, 28 24, 43 34 Z"
            fill="none"
            stroke="#E6B84C"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M60 34 C76 14, 92 24, 77 34 Z"
            fill="none"
            stroke="#E6B84C"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="33" r="5" fill="#F5D37A" />
        </motion.g>
      </svg>

      {/* Floating sparkles */}
      <motion.span
        className="absolute -top-1 right-1 text-gold"
        animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.6, 1, 0.6], rotate: [0, 15, 0] }}
        transition={{ duration: 2.2, repeat: Infinity }}
      >
        <Sparkles size={16} />
      </motion.span>
    </motion.div>
  );
}
