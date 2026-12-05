"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Ban, Loader2, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  CancelServiceResult,
  ServiceRequestSummary,
} from "@/types/service";

interface CancelServiceModalProps {
  open: boolean;
  role: "cliente" | "transportista";
  solicitud: ServiceRequestSummary;
  onClose: () => void;
  onSuccess: (result: CancelServiceResult) => void;
}

interface CancellationPreview {
  lines: string[];
  penalidad: number;
  reembolsoCliente: number;
  compensacion: number;
  plataforma: number;
  reintegroGarantia: number;
}

function money(value: number) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

export function getCancellationPreview(
  role: "cliente" | "transportista",
  solicitud: ServiceRequestSummary
): CancellationPreview {
  const total = Number(solicitud.precio_total || 0);
  const deposito = Number(solicitud.deposito_cliente || 0);
  const garantia = Number(solicitud.garantia_transportista || 0);

  if (role === "cliente") {
    if (solicitud.estado === "Pendiente") {
      return {
        penalidad: 0,
        reembolsoCliente: deposito,
        compensacion: 0,
        plataforma: 0,
        reintegroGarantia: 0,
        lines: [
          "Aún no hay un transportista asignado, por lo que no se aplica penalidad.",
          `Se devuelve el 100% de tu adelanto retenido (${money(deposito)}) a tu saldo disponible.`,
        ],
      };
    }

    // Penalidad completa: se pierde el 100% del adelanto retenido.
    const penalidad = deposito;
    // Compensación al transportista: 10% del total, sin superar la penalidad.
    const compensacion = Math.min(
      Math.round(total * 0.1 * 100) / 100,
      penalidad
    );
    // La plataforma retiene la diferencia que no se transfiere.
    const plataforma = Math.max(
      Math.round((penalidad - compensacion) * 100) / 100,
      0
    );

    const lines = [
      `Cancelas con un transportista asignado: la penalidad es el 100% de tu adelanto retenido (${money(
        penalidad
      )}).`,
      `El transportista recibe ${money(
        compensacion
      )} como compensación por el viaje.`,
    ];

    if (plataforma > 0) {
      lines.push(
        `La plataforma retiene ${money(
          plataforma
        )} por la gestión de la cancelación.`
      );
    }

    lines.push(
      "No recibirás reembolso a tu saldo disponible.",
      `Se devuelve la garantía del transportista (${money(
        garantia
      )}) porque el inconveniente no fue su responsabilidad.`
    );

    return {
      penalidad,
      reembolsoCliente: 0,
      compensacion,
      plataforma,
      reintegroGarantia: garantia,
      lines,
    };
  }

  return {
    penalidad: garantia,
    reembolsoCliente: deposito,
    compensacion: garantia,
    plataforma: 0,
    reintegroGarantia: 0,
    lines: [
      `Cancelar el servicio implica perder el 100% de tu garantía retenida (${money(
        garantia
      )}) como penalidad.`,
      `El cliente recupera su adelanto (${money(
        deposito
      )}) y recibe la garantía completa como compensación (${money(
        garantia
      )}) por el inconveniente.`,
    ],
  };
}

export default function CancelServiceModal({
  open,
  role,
  solicitud,
  onClose,
  onSuccess,
}: CancelServiceModalProps) {
  const [motivo, setMotivo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(
    () => getCancellationPreview(role, solicitud),
    [role, solicitud]
  );

  if (!open) return null;

  const resetForm = () => {
    setMotivo("");
    setError(null);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "cancelar_solicitud",
        {
          p_solicitud_id: solicitud.id,
          p_motivo: motivo.trim() || null,
        }
      );

      if (rpcError) throw rpcError;

      resetForm();
      onSuccess(data as CancelServiceResult);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cancelar el servicio. Inténtalo nuevamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-service-title"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-black/5 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 p-6 pb-4 border-b border-zinc-100">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <Ban className="w-5 h-5" />
            </span>
            <div>
              <h2
                id="cancel-service-title"
                className="text-[20px] font-bold text-zinc-900"
              >
                {role === "cliente" ? "Cancelar servicio" : "Detener servicio"}
              </h2>
              <p className="text-[13px] text-zinc-500 mt-0.5">
                Revisa las retenciones y compensaciones antes de confirmar.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="text-[13px] font-bold uppercase tracking-wide">
                Compensación aplicable
              </span>
            </div>
            <ul className="space-y-1.5 text-[13px] text-amber-900/90 leading-relaxed">
              {preview.lines.map((line) => (
                <li key={line} className="flex gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-amber-500 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <label className="block space-y-2">
            <span className="text-[13px] font-semibold text-zinc-700">
              Motivo de la cancelación (opcional)
            </span>
            <textarea
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
              rows={3}
              maxLength={300}
              placeholder="Cuéntanos brevemente qué ocurrió..."
              className="w-full rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 text-[14px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-amber-300 resize-none"
            />
          </label>

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-[13px] text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="p-6 pt-4 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto px-5 py-3 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-[13px] transition cursor-pointer disabled:opacity-50"
          >
            Mantener servicio
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-[13px] shadow-md shadow-red-600/20 transition cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Procesando...</span>
              </>
            ) : (
              <>
                <Ban className="w-4 h-4" />
                <span>Confirmar cancelación</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
