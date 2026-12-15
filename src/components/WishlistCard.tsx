"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ExternalLink, Gift, Pencil, Trash2 } from "lucide-react";

export type Wish = {
  id: string;
  title: string;
  description: string;
  productUrl: string | null;
  price: number | null;
  imageUrl: string | null;
};

type WishlistCardProps = {
  wish: Wish;
  index: number;
  own?: boolean;
  onEdit?: (wish: Wish) => void;
  onDelete?: (id: string) => void;
};

export function WishlistCard({ wish, index, own = false, onEdit, onDelete }: WishlistCardProps) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.04, 0.24) }}
      className="group flex gap-3.5 rounded-2xl border border-stone-200/80 bg-white/90 p-3 shadow-sm transition hover:border-pine/30 hover:shadow-md"
    >
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cream">
        {wish.imageUrl ? (
          <Image
            src={wish.imageUrl}
            alt={wish.title}
            fill
            sizes="80px"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-gold">
            <Gift size={20} strokeWidth={1.6} />
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              #{index + 1}
            </span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h4 className="truncate font-bold text-stone-800 text-sm sm:text-base">{wish.title}</h4>
            {wish.price !== null && (
              <span className="shrink-0 rounded-full bg-pine-soft px-2 py-0.5 text-xs font-bold text-pine">
                ${Number(wish.price).toFixed(2)}
              </span>
            )}
          </div>
          {wish.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
              {wish.description}
            </p>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          {wish.productUrl ? (
            <a
              href={wish.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-holly hover:text-holly-dark hover:underline"
            >
              View item <ExternalLink size={12} />
            </a>
          ) : (
            <span />
          )}

          {own && (
            <div className="no-print flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit?.(wish)}
                aria-label={`Edit ${wish.title}`}
                className="rounded-lg p-1.5 text-stone-400 transition hover:bg-pine-soft hover:text-pine"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(wish.id)}
                aria-label={`Delete ${wish.title}`}
                className="rounded-lg p-1.5 text-stone-400 transition hover:bg-holly-soft hover:text-holly"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
