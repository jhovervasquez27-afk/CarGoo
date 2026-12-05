import React from "react";
import Link from "next/link";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light";
}

const ICON_SIZES: Record<NonNullable<LogoProps["size"]>, string> = {
  sm: "h-7",
  md: "h-10",
  lg: "h-12",
};

const WORDMARK_SIZES: Record<NonNullable<LogoProps["size"]>, string> = {
  sm: "text-[18px]",
  md: "text-[21px]",
  lg: "text-[25px]",
};

export default function Logo({
  className = "",
  size = "md",
  variant = "dark",
}: LogoProps) {
  const isLight = variant === "light";

  return (
    <Link
      href="/"
      aria-label="CarGoo — Inicio"
      className={`inline-flex items-center gap-2.5 select-none ${
        isLight ? "bg-white px-4 sm:px-5 py-2 rounded-2xl border border-black/5 shadow-sm" : ""
      } ${className}`}
    >
      <img
        src="/logoCarGoo.png"
        alt="CarGoo"
        className={`${ICON_SIZES[size]} w-auto object-contain shrink-0`}
      />
      <span
        className={`${WORDMARK_SIZES[size]} font-bold tracking-[-0.04em] leading-none ${
          isLight ? "text-[#141416]" : "text-white"
        }`}
      >
        Car<span className={isLight ? "text-orange-500" : "text-amber-400"}>Goo</span>
      </span>
    </Link>
  );
}
