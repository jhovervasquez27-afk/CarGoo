"use client";

import React from "react";
import {
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  Handshake,
} from "lucide-react";
import { ServiceStatus } from "@/types/service";

interface ServiceStatusBadgeProps {
  estado: ServiceStatus;
  label?: string;
  className?: string;
}

const STATUS_STYLES: Record<
  ServiceStatus,
  { className: string; icon: React.ReactNode }
> = {
  Pendiente: {
    className: "bg-amber-50 text-amber-700 border border-amber-200",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  Asignado: {
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    icon: <Handshake className="w-3.5 h-3.5" />,
  },
  EnCurso: {
    className: "bg-blue-50 text-blue-700 border border-blue-200",
    icon: <Truck className="w-3.5 h-3.5" />,
  },
  Completado: {
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  Cancelado: {
    className: "bg-zinc-100 text-zinc-600 border border-zinc-200",
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export default function ServiceStatusBadge({
  estado,
  label,
  className = "",
}: ServiceStatusBadgeProps) {
  const style = STATUS_STYLES[estado] ?? STATUS_STYLES.Pendiente;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold ${style.className} ${className}`}
    >
      {style.icon}
      <span>{label ?? estado}</span>
    </span>
  );
}
