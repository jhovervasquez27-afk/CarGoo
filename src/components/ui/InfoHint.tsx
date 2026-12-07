"use client";

import React, { useEffect, useState } from "react";
import { Info, X } from "lucide-react";

interface InfoHintProps {
  title: string;
  children: React.ReactNode;
  label?: string;
  className?: string;
  buttonClassName?: string;
}

/**
 * Icono de información discreto que abre un modal con el detalle.
 * Mantiene las vistas limpias: la explicación vive detrás del icono.
 */
export default function InfoHint({
  title,
  children,
  label = "Más información",
  className = "",
  buttonClassName = "",
}: InfoHintProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-zinc-400 hover:text-amber-700 hover:bg-amber-50 transition cursor-pointer ${buttonClassName}`}
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className={`bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-5 sm:p-6 space-y-4 ${className}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-[16px] font-bold text-[#171717]">
                {title}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar información"
                className="p-1.5 rounded-full text-zinc-500 hover:bg-zinc-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-[13px] text-zinc-600 leading-relaxed space-y-2.5">
              {children}
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 rounded-full bg-[#171717] hover:bg-zinc-800 text-white text-[12px] font-bold transition cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
