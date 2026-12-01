import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  /**
   * Standard card padding (px-6 py-5). Disable for cards with
   * edge-to-edge content (tables, banners, media) — these get
   * overflow-hidden so children clip to the rounded corners.
   */
  padded?: boolean;
  className?: string;
}

/** The standard surface container used across the site. */
export function Card({ children, padded = true, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-line/80 bg-surface/85 shadow-sm shadow-black/10 ${
        padded ? "px-5 py-5 sm:px-6" : "overflow-hidden"
      } ${className}`}
    >
      {children}
    </div>
  );
}
