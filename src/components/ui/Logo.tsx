import React from "react";
import Link from "next/link";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light";
}

export default function Logo({
  className = "",
  size = "md",
  variant = "dark",
}: LogoProps) {
  const heightClasses = {
    sm: "h-7",
    md: "h-10",
    lg: "h-12",
  };

  if (variant === "light") {
    return (
      <Link
        href="/"
        className={`inline-flex items-center bg-white px-4 py-2 rounded-full select-none ${className}`}
      >
        <img
          src="/logoCarGoo.png"
          alt="CarGoo"
          className={`${heightClasses[size]} w-auto object-contain`}
        />
      </Link>
    );
  }

  return (
    <Link href="/" className={`inline-flex items-center select-none ${className}`}>
      <img
        src="/logoCarGoo.png"
        alt="CarGoo"
        className={`${heightClasses[size]} w-auto object-contain`}
      />
    </Link>
  );
}
