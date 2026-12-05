"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Loader2,
  Receipt,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  FinalizeServiceResult,
  ServiceRequestSummary,
} from "@/types/service";

interface FinalizeServiceModalProps {
  open: boolean;
  solicitud: ServiceRequestSummary;
  onClose: () => void;
  onSuccess: (result: FinalizeServiceResult) => void;
}

function money(value: number) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

export default function FinalizeServiceModal({
  open,
  solicitud,
  onClose,
  onSuccess,
}: FinalizeServiceModalProps) {
  const [confirmoEfectivo, setConfirmoEfectivo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const breakdown = useMemo(() => {
    const total = Number(solicitud.precio_total || 0);
    const deposito = Number(solicitud.deposito_cliente || 0);
    const garantia = Number(solicitud.garantia_transportista || 0);
    const efectivo = Math.max(total - deposito, 0);
    const comision = Math.min(
      Math.round(total * 0.1 * 100) / 100,
      deposito
    );
    const pago = Math.max(deposito - comision, 0);

    return { total, deposito, garantia, efectivo, comision, pago };
  }, [solicitud]);

  if (!open) return null;

  const resetForm = () => {
    setConfirmoEfectivo(false);
    setError(null);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    if (isSubmitting || !confirmoEfectivo) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "finalizar_servicio",
        {
          p_solicitud_id: solicitud.id,
          p_confirmo_efectivo: true,
        }
      );

      if (rpcError) throw rpcError;

      resetForm();
      onSuccess(data as FinalizeServiceResult);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo finalizar el servicio. Inténtalo nuevamente."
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
      aria-labelledby="finalize-service-title"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-black/5 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 p-6 pb-4 border-b border-zinc-100">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </span>
            <div>
              <h2
                id="finalize-service-title"
                className="text-[20px] font-bold text-zinc-900"
              >
                Finalizar y liquidar
              </h2>
              <p className="text-[13px] text-zinc-500 mt-0.5">
                Declara el servicio completado y confirma el cobro en efectivo.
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
          <div className="rounded-2xl bg-[#171717] text-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
                Cobro en efectivo (85%)
              </span>
              <span className="text-[22px] font-bold text-amber-400">
                {money(breakdown.efectivo)}
              </span>
            </div>

            <div className="border-t border-white/10 pt-3 space-y-1.5 text-[13px]">
              <div className="flex justify-between gap-3 text-zinc-300">
                <span>Depósito retenido del cliente (15%)</span>
                <span className="font-semibold text-white">
                  {money(breakdown.deposito)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-zinc-300">
                <span>Comisión de la plataforma (10% del total)</span>
                <span className="font-semibold text-red-300">
                  - {money(breakdown.comision)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-zinc-300">
                <span>Garantía que se te devuelve (25%)</span>
                <span className="font-semibold text-emerald-300">
                  + {money(breakdown.garantia)}
                </span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-white/10">
                <span className="font-semibold text-white">
                  Transferencia a tu saldo
                </span>
                <span className="font-bold text-amber-400">
                  {money(breakdown.pago)}
                </span>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmoEfectivo}
              onChange={(event) => setConfirmoEfectivo(event.target.checked)}
              className="mt-0.5 w-4 h-4 accent-amber-500 cursor-pointer"
            />
            <span className="text-[13px] text-amber-900 leading-relaxed">
              Confirmo que ya cobré{" "}
              <strong>{money(breakdown.efectivo)}</strong> en efectivo al
              cliente y que el traslado fue entregado correctamente.
            </span>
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
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || !confirmoEfectivo}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-bold text-[13px] shadow-md shadow-orange-500/20 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Liquidando...</span>
              </>
            ) : (
              <>
                <BadgeCheck className="w-4 h-4" />
                <span>Declarar completado</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
