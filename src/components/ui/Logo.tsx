import React from "react";
import Link from "next/link";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export default function Logo({ className = "", size = "md", showTagline = false }: LogoProps) {
  const iconSizes = {
    sm: "h-7 w-auto",
    md: "h-9 w-auto",
    lg: "h-12 w-auto",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-2xl",
    lg: "text-3xl",
  };

  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 group ${className}`}>
      {/* Isotipo CarGoo basado en el logotipo oficial */}
      <div className="relative flex items-center justify-center shrink-0">
        <svg
          className={`${iconSizes[size]} transition-transform duration-300 group-hover:scale-105`}
          viewBox="0 0 100 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Líneas de velocidad */}
          <line x1="2" y1="18" x2="16" y2="18" stroke="#0F2449" strokeWidth="3" strokeLinecap="round" />
          <line x1="8" y1="24" x2="22" y2="24" stroke="#0F2449" strokeWidth="3" strokeLinecap="round" />
          <line x1="4" y1="30" x2="18" y2="30" stroke="#0F2449" strokeWidth="3" strokeLinecap="round" />

          {/* Caja naranja de carga */}
          <rect x="25" y="14" width="28" height="24" rx="2" fill="#F97316" />
          <path d="M37 14V22H41V14H37Z" fill="#EA580C" />

          {/* Cabina y chasis del camión (Azul Marino #0F2449) */}
          <path
            d="M50 20H66L75 30V40H22V36H50V20Z"
            fill="#0F2449"
          />
          {/* Ventana de la cabina */}
          <path d="M54 23H64L70 30H54V23Z" fill="#FFFFFF" />

          {/* Ruedas */}
          <circle cx="34" cy="42" r="6" fill="#0F2449" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="34" cy="42" r="2.5" fill="#FFFFFF" />
          <circle cx="68" cy="42" r="6" fill="#0F2449" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="68" cy="42" r="2.5" fill="#FFFFFF" />

          {/* Pin de ubicación naranja y línea base */}
          <path
            d="M8 43C8 40 10.5 38 13.5 38C16.5 38 19 40 19 43C19 47 13.5 53 13.5 53C13.5 53 8 47 8 43Z"
            fill="#F97316"
          />
          <circle cx="13.5" cy="42.5" r="2" fill="#FFFFFF" />
          <line x1="17" y1="46" x2="80" y2="46" stroke="#0F2449" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>

      {/* Logotipo escrito */}
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 leading-none">
          <span className={`font-black tracking-tight text-[#0F2449] ${textSizes[size]}`}>
            CARGOO
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 uppercase tracking-wider">
            Huamanga
          </span>
        </div>
        {showTagline && (
          <span className="text-xs text-slate-500 font-medium tracking-tight mt-0.5">
            Tu carga, nuestro destino
          </span>
        )}
      </div>
    </Link>
  );
}
