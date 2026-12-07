"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuote } from "@/context/QuoteContext";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { calculateQuote, validateCargoWeight } from "@/lib/pricing/calculator";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import {
  CARGO_PHOTOS_BUCKET,
  getStoragePublicUrl,
} from "@/lib/photos/validation";
import {
  Truck,
  Car,
  Bike,
  Users,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Receipt,
  Sparkles,
  Wallet,
  Loader2,
  Radio,
  Timer,
  Image as ImageIcon,
} from "lucide-react";

export default function QuoteSummaryStep() {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const { draft, setStep, resetDraft } = useQuote();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const vehicleCategory = draft.vehicleCategory || "camioneta";
  const vehicleConfig = VEHICLE_CONFIGS[vehicleCategory] || VEHICLE_CONFIGS.camioneta;
  const helpersCount = draft.needHelpers ? 1 : 0;
  const distanceKm = draft.distanceKm || 0;
  const waitMinutes = draft.waitMinutes ?? 30;
  const waitLabel =
    waitMinutes < 60
      ? `${waitMinutes} minutos`
      : `${(waitMinutes / 60).toFixed(waitMinutes % 60 === 0 ? 0 : 1)} horas`;
  const selectedCarrierCount = draft.allowedCarrierIds?.length ?? 0;
  const cargoPhotoUrl = getStoragePublicUrl(
    CARGO_PHOTOS_BUCKET,
    draft.cargoPhotoPath
  );

  const weightValidation = validateCargoWeight(vehicleCategory, draft.approxWeightKg);
  const isOverweight = !weightValidation.isValid;

  const hasValidData =
    Boolean(draft.vehicleCategory) &&
    Boolean(draft.description) &&
    Boolean(draft.origin) &&
    Boolean(draft.destination) &&
    distanceKm > 0 &&
    Boolean(draft.scheduledDate) &&
    Boolean(draft.scheduledTime) &&
    !isOverweight;

  const quote = useMemo(() => {
    if (!hasValidData) return null;
    try {
      return calculateQuote({
        vehicleCategory,
        distanceKm,
        helpersCount,
        approxWeightKg: draft.approxWeightKg,
      });
    } catch {
      return null;
    }
  }, [hasValidData, vehicleCategory, distanceKm, helpersCount, draft.approxWeightKg]);

  const saldoDisponible = user?.saldoDisponible ?? 0;
  const hasEnoughBalance = quote ? saldoDisponible >= quote.depositAmount : false;

  const handleConfirmarSolicitud = async () => {
    if (!quote || !draft.origin || !draft.destination || isSubmitting) return;
    setSubmitError(null);

    if (!hasEnoughBalance) {
      setSubmitError(
        `Saldo insuficiente. Necesitas S/ ${quote.depositAmount.toFixed(2)} para cubrir el 15% de depósito.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.rpc("confirmar_y_publicar_solicitud", {
        p_categoria_vehiculo: vehicleCategory,
        p_descripcion_carga: draft.description,
        p_requiere_ayudantes: Boolean(draft.needHelpers),
        p_origen_texto: draft.origin.address,
        p_destino_texto: draft.destination.address,
        p_distancia_km: distanceKm,
        p_fecha_servicio: draft.scheduledDate,
        p_hora_salida: draft.scheduledTime,
        p_precio_total: quote.totalPrice,
        p_transportista_ids: draft.allowedCarrierIds,
        p_minutos_espera: waitMinutes,
        p_foto_carga_path: draft.cargoPhotoPath,
      });

      if (error) throw error;

      await refreshProfile();
      resetDraft();
      router.push("/requests");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Ocurrió un error al confirmar y publicar tu solicitud.";
      setSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderVehicleIcon = (cat: VehicleCategory) => {
    const iconClass = "w-6 h-6 text-amber-400";
    switch (cat) {
      case "moto":
        return <Bike className={iconClass} />;
      case "auto":
        return <Car className={iconClass} />;
      case "camioneta":
      default:
        return <Truck className={iconClass} />;
    }
  };

  if (isOverweight) {
    return (
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border-2 border-red-200 p-8 sm:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <span className="inline-block px-3.5 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full uppercase tracking-wider">
            Incompatibilidad de Carga Detectada
          </span>
          <h2 className="text-2xl font-bold text-[#171717]">Capacidad Máxima Excedida</h2>
          <p className="text-sm text-zinc-600 max-w-lg mx-auto leading-relaxed">
            {weightValidation.errorMessage}
          </p>
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-2xl max-w-md mx-auto text-xs text-red-800 flex items-center justify-between">
            <span>
              Peso registrado: <strong className="text-red-900 font-black">{draft.approxWeightKg} kg</strong>
            </span>
            <span>
              Capacidad {vehicleConfig.name}:{" "}
              <strong className="text-red-900 font-black">{vehicleConfig.maxCapacityKg} kg</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="w-full sm:w-auto px-7 py-3 rounded-full bg-[#171717] hover:bg-zinc-800 font-semibold text-xs text-white transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            <span>Regresar al Paso 1 para ajustar</span>
          </button>
        </div>
      </div>
    );
  }

  if (!hasValidData || !quote) {
    return (
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-8 sm:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#171717]">Información incompleta para cotizar</h2>
          <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
            Completa la configuración de carga y traza la ruta en el mapa de Huamanga para ver el presupuesto exacto.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="w-full sm:w-auto px-6 py-3 rounded-full border border-zinc-200 font-semibold text-xs text-zinc-700 hover:bg-zinc-50 transition cursor-pointer"
          >
            ← Configurar Carga (Paso 1)
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#171717] hover:bg-zinc-800 font-semibold text-xs text-white transition shadow-sm cursor-pointer"
          >
            ← Seleccionar Ruta (Paso 2)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Resumen de Carga y Ruta */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-9 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-100">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Paso 3 de 3
            </span>
            <h2 className="text-[24px] sm:text-[28px] font-bold text-[#171717] tracking-[-0.02em]">
              Resumen y confirmación
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-white text-zinc-700 text-xs font-semibold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-zinc-500" />
              <span>Editar Ruta</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-white text-zinc-700 text-xs font-semibold transition cursor-pointer"
            >
              <span>Editar Carga</span>
            </button>
          </div>
        </div>

        {/* 2. Tarjetas alternadas: Carga (Oscura) y Ruta (Clara) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
          <div className="p-6 rounded-3xl bg-[#171717] text-white space-y-4 shadow-[0_12px_30px_rgb(0,0,0,0.12)]">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Detalle del Transporte
              </span>
              <span className="text-[10px] font-bold text-amber-300 bg-amber-400/15 px-2.5 py-1 rounded-full uppercase">
                Vehículo y carga
              </span>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                {renderVehicleIcon(vehicleCategory)}
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-white">{vehicleConfig.name}</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Capacidad máxima: {vehicleConfig.maxCapacityKg} kg
                </p>
              </div>
            </div>

            <div className="text-xs space-y-2 pt-1 text-zinc-300">
              <p>
                <span className="font-semibold text-white">Bienes:</span>{" "}
                <span className="italic">&ldquo;{draft.description}&rdquo;</span>
              </p>
              <p>
                <span className="font-semibold text-white">Bultos / Peso aprox.:</span>{" "}
                {draft.packageCount !== null ? `${draft.packageCount} bultos` : "No especificado"} ·{" "}
                {draft.approxWeightKg !== null ? `${draft.approxWeightKg} kg` : "No especificado"}
              </p>
              <p className="flex items-center gap-1.5 font-semibold text-white">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Ayudantes:</span>{" "}
                <span className={draft.needHelpers ? "text-amber-300" : "text-zinc-400"}>
                  {draft.needHelpers
                    ? "1 ayudante solicitado (sin costo)"
                    : "Sin ayudantes (S/ 0.00)"}
                </span>
              </p>
            </div>

            {cargoPhotoUrl && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                  Foto de la carga
                </span>
                <img
                  src={cargoPhotoUrl}
                  alt="Fotografía de la carga"
                  className="w-full max-h-48 object-cover rounded-2xl border border-white/10"
                />
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl bg-zinc-50/90 border border-zinc-200/80 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200/70">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Itinerario y Distancia
              </span>
              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full uppercase">
                Ruta Mapbox
              </span>
            </div>

            <div className="text-xs space-y-3 text-zinc-700">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#171717] text-amber-400 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">
                  A
                </span>
                <div>
                  <span className="text-[10px] uppercase font-bold text-zinc-400 block">Origen</span>
                  <p className="font-semibold text-[#171717] leading-snug">{draft.origin?.address}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">
                  B
                </span>
                <div>
                  <span className="text-[10px] uppercase font-bold text-zinc-400 block">Destino</span>
                  <p className="font-semibold text-[#171717] leading-snug">{draft.destination?.address}</p>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200/70 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-zinc-400 block">Distancia Vial</span>
                <span className="text-sm font-bold text-[#171717]">
                  {distanceKm} km {draft.durationMinutes > 0 && `(~${draft.durationMinutes} min)`}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-zinc-400 block">Fecha y Hora</span>
                <span className="text-sm font-bold text-[#171717]">
                  {draft.scheduledDate} · {draft.scheduledTime}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Tarjeta Principal de Cotización */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-9 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[19px] font-bold text-[#171717]">Desglose de la tarifa</h3>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
              Precio Total Estimado
            </span>
            <span className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight">
              S/ {quote.totalPrice.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-3 text-xs sm:text-sm">
          <div className="flex items-center justify-between py-1.5 text-zinc-600">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-zinc-400" />
              <span>Tarifa Base ({vehicleConfig.name})</span>
            </div>
            <span className="font-bold text-[#171717]">S/ {quote.basePrice.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between py-1.5 text-zinc-600">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>
                Distancia vial recorrida ({distanceKm} km × S/ {vehicleConfig.costPerKm.toFixed(2)}/km)
              </span>
            </div>
            <span className="font-bold text-[#171717]">S/ {quote.distancePrice.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between py-1.5 text-zinc-600">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              <span>
                Personal de apoyo ({helpersCount} ayudante{helpersCount !== 1 ? "s" : ""}, sin costo)
              </span>
            </div>
            <span className="font-bold text-[#171717]">S/ {quote.helpersPrice.toFixed(2)}</span>
          </div>

          <div className="pt-4 border-t border-zinc-100 flex items-center justify-between font-bold text-base text-[#171717]">
            <span>Total Liquidación Estimada</span>
            <span className="text-xl font-bold text-amber-600">S/ {quote.totalPrice.toFixed(2)}</span>
          </div>
        </div>

        {/* 4. Distribución del Pago */}
        <div className="pt-4 border-t border-zinc-100">
          <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block mb-3">
            Pago
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-amber-900">
                  15% Depósito
                </span>
                <span className="text-[15px] font-bold text-amber-900">
                  S/ {quote.depositAmount.toFixed(2)}
                </span>
              </div>
              <p className="text-[11px] text-amber-800/80 mt-0.5">
                Se retiene al publicar.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-emerald-900">
                  85% al transportista
                </span>
                <span className="text-[15px] font-bold text-emerald-900">
                  S/ {quote.cashAmount.toFixed(2)}
                </span>
              </div>
              <p className="text-[11px] text-emerald-800/80 mt-0.5">
                Pago directo al entregar.
              </p>
            </div>
          </div>
        </div>

        {/* 5. Visibilidad y espera de aceptación */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-zinc-100">
          <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200/80">
            <span className="flex items-center gap-2 text-[12px] font-semibold text-zinc-700">
              <Radio className="w-4 h-4 text-emerald-600" />
              Visibilidad
            </span>
            <span className="text-[12px] font-bold text-[#171717]">
              {selectedCarrierCount > 0
                ? `${selectedCarrierCount} seleccionado${
                    selectedCarrierCount === 1 ? "" : "s"
                  }`
                : "Todos los activos"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-amber-50/80 border border-amber-200/80">
            <span className="flex items-center gap-2 text-[12px] font-semibold text-amber-900">
              <Timer className="w-4 h-4 text-amber-600" />
              Espera
            </span>
            <span className="text-[12px] font-bold text-[#171717]">
              {waitLabel}
            </span>
          </div>
        </div>

        {/* 6. Verificación de Saldo en Billetera */}
        <div
          className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            hasEnoughBalance
              ? "bg-emerald-50/60 border-emerald-200 text-emerald-900"
              : "bg-amber-50 border-amber-300 text-amber-900"
          }`}
        >
          <div className="flex items-start gap-3">
            <Wallet
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                hasEnoughBalance ? "text-emerald-600" : "text-amber-600"
              }`}
            />
            <div className="text-xs">
              <p className="font-bold">
                Tu saldo disponible actual: S/ {saldoDisponible.toFixed(2)}
              </p>
              {hasEnoughBalance ? (
                <p className="text-emerald-700 mt-0.5">
                  Tienes crédito suficiente. Se retendrán <strong>S/ {quote.depositAmount.toFixed(2)}</strong> como garantía.
                </p>
              ) : (
                <p className="text-amber-800 mt-0.5">
                  Saldo insuficiente para cubrir el 15% (<strong>S/ {quote.depositAmount.toFixed(2)}</strong>). Recarga tu billetera primero para confirmar.
                </p>
              )}
            </div>
          </div>

          {!hasEnoughBalance && (
            <Link
              href="/wallet"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#171717] hover:bg-zinc-800 text-white font-semibold text-xs shrink-0 transition"
            >
              Recargar Billetera →
            </Link>
          )}
        </div>

        {submitError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {/* 6. Barra de Acciones */}
        <div className="flex justify-end pt-5 border-t border-zinc-100">
          <button
            type="button"
            onClick={handleConfirmarSolicitud}
            disabled={!hasEnoughBalance || isSubmitting}
            className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:from-zinc-200 disabled:to-zinc-200 disabled:text-zinc-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-orange-500/20 cursor-pointer disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Publicando solicitud...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  Confirmar y publicar (S/ {quote.depositAmount.toFixed(2)})
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}