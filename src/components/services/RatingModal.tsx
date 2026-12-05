"use client";

import React, { useState } from "react";
import { AlertTriangle, Loader2, Star, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { RateServiceResult } from "@/types/service";
import StarRating from "./StarRating";

interface RatingModalProps {
  open: boolean;
  solicitudId: string | null;
  descripcion?: string;
  onClose: () => void;
  onSuccess: (result: RateServiceResult, comentario: string | null) => void;
}

export default function RatingModal({
  open,
  solicitudId,
  descripcion,
  onClose,
  onSuccess,
}: RatingModalProps) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !solicitudId) return null;

  const resetForm = () => {
    setEstrellas(0);
    setComentario("");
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

    if (estrellas < 1) {
      setError("Selecciona una calificación de 1 a 5 estrellas.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "calificar_servicio",
        {
          p_solicitud_id: solicitudId,
          p_estrellas: estrellas,
          p_comentario: comentario.trim() || null,
        }
      );

      if (rpcError) throw rpcError;

      resetForm();
      onSuccess(
        data as RateServiceResult,
        comentario.trim() || null
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo registrar la calificación. Inténtalo nuevamente."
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
      aria-labelledby="rating-service-title"
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-black/5 overflow-hidden">
        <div className="flex items-start justify-between gap-4 p-6 pb-4 border-b border-zinc-100">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 fill-amber-400" />
            </span>
            <div>
              <h2
                id="rating-service-title"
                className="text-[20px] font-bold text-zinc-900"
              >
                Calificar servicio
              </h2>
              <p className="text-[13px] text-zinc-500 mt-0.5">
                Tu opinión mantiene el estándar de calidad de los
                transportistas.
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

        <div className="p-6 space-y-5">
          {descripcion && (
            <p className="text-[13px] text-zinc-600 bg-[#f5f5f7] rounded-2xl p-3.5">
              <strong className="text-zinc-900">Servicio:</strong>{" "}
              {descripcion}
            </p>
          )}

          <div className="flex flex-col items-center gap-2.5 py-2">
            <StarRating
              value={estrellas}
              onChange={setEstrellas}
              size="lg"
              readOnly={isSubmitting}
            />
            <span className="text-[13px] font-semibold text-zinc-600">
              {estrellas === 0
                ? "Toca las estrellas para calificar"
                : estrellas === 1
                ? "Muy malo"
                : estrellas === 2
                ? "Malo"
                : estrellas === 3
                ? "Regular"
                : estrellas === 4
                ? "Bueno"
                : "Excelente"}
            </span>
          </div>

          <label className="block space-y-2">
            <span className="text-[13px] font-semibold text-zinc-700">
              Comentario (opcional)
            </span>
            <textarea
              value={comentario}
              onChange={(event) => setComentario(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="¿Cómo fue tu experiencia con el transportista?"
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

        <div className="p-6 pt-0 flex flex-col sm:flex-row sm:items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto px-5 py-3 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-[13px] transition cursor-pointer disabled:opacity-50"
          >
            Ahora no
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || estrellas < 1}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-bold text-[13px] shadow-md shadow-orange-500/20 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando...</span>
              </>
            ) : (
              <>
                <Star className="w-4 h-4" />
                <span>Enviar calificación</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
