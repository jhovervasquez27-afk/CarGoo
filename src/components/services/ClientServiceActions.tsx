"use client";

import React, { useState } from "react";
import { Ban, CheckCircle2, Star } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  CancelServiceResult,
  RateServiceResult,
  ServiceFeedback,
  ServiceRating,
  ServiceRequestSummary,
} from "@/types/service";
import CancelServiceModal from "./CancelServiceModal";
import RatingModal from "./RatingModal";
import StarRating from "./StarRating";

interface ClientServiceActionsProps {
  solicitud: ServiceRequestSummary & { descripcion_carga?: string };
  rating?: ServiceRating | null;
  onChanged: () => void | Promise<void>;
  onFeedback?: (feedback: ServiceFeedback) => void;
  className?: string;
}

function money(value: number) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

export default function ClientServiceActions({
  solicitud,
  rating,
  onChanged,
  onFeedback,
  className = "",
}: ClientServiceActionsProps) {
  const { refreshProfile } = useAuth();
  const [showCancel, setShowCancel] = useState(false);
  const [showRating, setShowRating] = useState(false);

  const canCancel = ["Pendiente", "Asignado", "EnCurso"].includes(
    solicitud.estado
  );
  const canRate = solicitud.estado === "Completado" && !rating;

  const notifyChanged = async () => {
    await refreshProfile();
    await onChanged();
  };

  const handleCancelled = async (result: CancelServiceResult) => {
    setShowCancel(false);
    const penalidad = Number(result.penalidad || 0);
    const plataforma = Number(result.plataforma || 0);
    const parts: string[] = ["Servicio cancelado correctamente."];

    if (penalidad > 0) {
      parts.push(
        `Penalidad aplicada: ${money(penalidad)} (100% de tu adelanto).`
      );
    }
    parts.push(`Reembolso a tu saldo: ${money(result.reembolso_cliente)}.`);

    if (Number(result.compensacion) > 0) {
      parts.push(
        `Compensación transferida al transportista: ${money(
          result.compensacion
        )}.`
      );
    }
    if (plataforma > 0) {
      parts.push(`Retención de plataforma: ${money(plataforma)}.`);
    }
    if (Number(result.reintegro_garantia) > 0) {
      parts.push(
        `Garantía devuelta al transportista: ${money(
          result.reintegro_garantia
        )}.`
      );
    }

    onFeedback?.({ tipo: "ok", texto: parts.join(" ") });
    await notifyChanged();
  };

  const handleRated = async (
    result: RateServiceResult,
    comentario: string | null
  ) => {
    setShowRating(false);
    onFeedback?.({
      tipo: "ok",
      texto: `Calificación registrada: ${result.estrellas} de 5 estrellas.${
        comentario ? " Gracias por tu comentario." : ""
      }`,
    });
    await notifyChanged();
  };

  if (!canCancel && !canRate && !rating) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      {rating && (
        <div className="flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-full bg-amber-50 border border-amber-200">
          <StarRating value={rating.estrellas} readOnly size="sm" />
          <span className="text-[12px] font-bold text-amber-800">
            {rating.estrellas}/5
          </span>
          {rating.comentario && (
            <span className="text-[12px] text-amber-900/70 max-w-[220px] truncate">
              &ldquo;{rating.comentario}&rdquo;
            </span>
          )}
        </div>
      )}

      {canCancel && (
        <button
          type="button"
          onClick={() => setShowCancel(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white border border-red-200 text-red-700 hover:bg-red-50 text-[13px] font-bold transition cursor-pointer"
        >
          <Ban className="w-4 h-4" />
          <span>
            {solicitud.estado === "EnCurso"
              ? "Detener servicio"
              : "Cancelar servicio"}
          </span>
        </button>
      )}

      {canRate && (
        <button
          type="button"
          onClick={() => setShowRating(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 text-[13px] font-bold shadow-md shadow-orange-500/20 transition cursor-pointer"
        >
          <Star className="w-4 h-4" />
          <span>Calificar servicio</span>
        </button>
      )}

      {solicitud.estado === "Completado" && rating && (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Servicio calificado
        </span>
      )}

      <CancelServiceModal
        open={showCancel}
        role="cliente"
        solicitud={solicitud}
        onClose={() => setShowCancel(false)}
        onSuccess={handleCancelled}
      />

      <RatingModal
        open={showRating}
        solicitudId={solicitud.id}
        descripcion={solicitud.descripcion_carga}
        onClose={() => setShowRating(false)}
        onSuccess={handleRated}
      />
    </div>
  );
}
