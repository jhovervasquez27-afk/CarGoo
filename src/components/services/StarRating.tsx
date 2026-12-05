"use client";

import React, { useState } from "react";
import { Star } from "lucide-react";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StarRatingProps["size"]>, string> = {
  sm: "w-4 h-4",
  md: "w-6 h-6",
  lg: "w-8 h-8",
};

export default function StarRating({
  value,
  onChange,
  readOnly = false,
  size = "md",
  showValue = false,
  className = "",
}: StarRatingProps) {
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? value;
  const interactive = !readOnly && typeof onChange === "function";

  return (
    <div
      className={`inline-flex items-center gap-1 ${className}`}
      role={interactive ? "radiogroup" : undefined}
      aria-label="Calificación del servicio"
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= display;
        const icon = (
          <Star
            className={`${SIZE_CLASSES[size]} ${
              active ? "fill-amber-400 text-amber-400" : "text-zinc-300"
            }`}
          />
        );

        if (!interactive) {
          return (
            <span key={star} className="inline-flex" aria-hidden="true">
              {icon}
            </span>
          );
        }

        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange?.(star)}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(null)}
            aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
            aria-checked={value === star}
            role="radio"
            className="cursor-pointer rounded transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {icon}
          </button>
        );
      })}

      {showValue && (
        <span className="ml-1.5 text-xs font-bold text-zinc-600">
          {value.toFixed(1)}
        </span>
      )}
    </div>
  );
}
