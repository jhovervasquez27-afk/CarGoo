"use client";

import React, { useState } from "react";
import {
  Ban,
  BadgeCheck,
  Loader2,
  PlayCircle,
  Receipt,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import {
  CancelServiceResult,
  FinalizeServiceResult,
  ServiceFeedback,
  ServiceRequestSummary,
} from "@/types/service";
import CancelServiceModal from "./CancelServiceModal";
import FinalizeServiceModal from "./FinalizeServiceModal";

interface CarrierServiceActionsProps {
  solicitud: ServiceRequestSummary;
  onChanged: () => void | Promise<void>;
  onFeedback?: (feedback: ServiceFeedback) => void;
  className?: string;
}

function money(value: number) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

export default function CarrierServiceActions({
  solicitud,
  onChanged,
  onFeedback,
  className = "",
}: CarrierServiceActionsProps) {
  const { refreshProfile } = useAuth();
  const [showCancel, setShowCancel] = useState(false);
  const [showFinalize, setShowFinalize] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const isAssigned = solicitud.estado === "Asignado";
  const isInProgress = solicitud.estado === "EnCurso";

  if (!isAssigned && !isInProgress) return null;

  const notifyChanged = async () => {
    await refreshProfile();
    await onChanged();
  };

  const handleStart = async () => {
    if (isStarting) return;
    setIsStarting(true);
    try {
      const { error } = await supabase.rpc("iniciar_servicio", {
        p_solicitud_id: solicitud.id,
      });

      if (error) throw error;

      onFeedback?.({
        tipo: "ok",
        texto:
          "Servicio iniciado. Cuando entregues la carga y cobres el 85% en efectivo, podrás finalizarlo y liquidar el depósito.",
      });
      await notifyChanged();
    } catch (err: unknown) {
      onFeedback?.({
        tipo: "error",
        texto:
          err instanceof Error
            ? err.message
            : "No se pudo iniciar el servicio.",
      });
    } finally {
      setIsStarting(false);
    }
  };

  const handleCancelled = async (result: CancelServiceResult) => {
    setShowCancel(false);
    onFeedback?.({
      tipo: "ok",
      texto: `Servicio cancelado. Se aplicó una penalidad de ${money(
        result.penalidad
      )} sobre tu garantía: el cliente recuperó ${money(
        result.reembolso_cliente
      )} de su adelanto y recibió ${money(
        result.compensacion
      )} de compensación.`,
    });
    await notifyChanged();
  };

  const handleFinalized = async (result: FinalizeServiceResult) => {
    setShowFinalize(false);
    onFeedback?.({
      tipo: "ok",
      texto: `Servicio completado y liquidado. Se transfirieron ${money(
        result.pago_transportista
      )} a tu saldo (comisión de plataforma: ${money(
        result.comision_plataforma
      )}) y se te devolvió la garantía de ${money(
        result.garantia_reintegrada
      )}.`,
    });
    await notifyChanged();
  };

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      {isAssigned && (
        <button
          type="button"
          onClick={handleStart}
          disabled={isStarting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[13px] font-bold shadow-md shadow-black/10 transition cursor-pointer disabled:opacity-60"
        >
          {isStarting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Iniciando...</span>
            </>
          ) : (
            <>
              <PlayCircle className="w-4 h-4" />
              <span>Iniciar servicio</span>
            </>
          )}
        </button>
      )}

      {isInProgress && (
        <button
          type="button"
          onClick={() => setShowFinalize(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 text-[13px] font-bold shadow-md shadow-orange-500/20 transition cursor-pointer"
        >
          <Receipt className="w-4 h-4" />
          <span>Finalizar y liquidar</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => setShowCancel(true)}
        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white border border-red-200 text-red-700 hover:bg-red-50 text-[13px] font-bold transition cursor-pointer"
      >
        <Ban className="w-4 h-4" />
        <span>{isInProgress ? "Detener servicio" : "Cancelar servicio"}</span>
      </button>

      {isInProgress && (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-blue-700">
          <BadgeCheck className="w-3.5 h-3.5" />
          Cobra el 85% antes de finalizar
        </span>
      )}

      <CancelServiceModal
        open={showCancel}
        role="transportista"
        solicitud={solicitud}
        onClose={() => setShowCancel(false)}
        onSuccess={handleCancelled}
      />

      <FinalizeServiceModal
        open={showFinalize}
        solicitud={solicitud}
        onClose={() => setShowFinalize(false)}
        onSuccess={handleFinalized}
      />
    </div>
  );
}
