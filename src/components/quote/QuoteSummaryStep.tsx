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
  Truck,
  Car,
  Bike,
  Users,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Info,
  Receipt,
  Sparkles,
  Wallet,
  Loader2,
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
    const iconClass = "w-6 h-6 text-blue-600";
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
      <div className="bg-white rounded-2xl border-2 border-red-300 p-8 shadow-sm text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-inner">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full uppercase tracking-wider">
            Incompatibilidad de Carga Detectada
          </span>
          <h2 className="text-2xl font-black text-[#0F2449]">Capacidad Máxima Excedida</h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            {weightValidation.errorMessage}
          </p>
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl max-w-md mx-auto text-xs text-red-800 flex items-center justify-between">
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
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0F2449] hover:bg-[#1E3A8A] font-bold text-xs text-white transition shadow-sm flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Regresar al Paso 1 para Seleccionar otro Vehículo o Ajustar Peso</span>
          </button>
        </div>
      </div>
    );
  }

  if (!hasValidData || !quote) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-xl font-black text-[#0F2449]">Información incompleta para cotizar</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Para calcular el precio exacto de tu servicio, es necesario completar la configuración de carga y trazar la ruta en el mapa de Huamanga.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-50 transition"
          >
            ← Ir a Configurar Carga (Paso 1)
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0F2449] hover:bg-[#1E3A8A] font-bold text-xs text-white transition shadow-sm"
          >
            ← Ir a Seleccionar Ruta (Paso 2)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Encabezado del Paso 3 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              <span>Paso 3 de 3 • Cotización y Confirmación (HU-05 / HU-07)</span>
            </div>
            <h2 className="text-2xl font-black text-[#0F2449]">Cotización Automática del Flete</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Resumen integral de tu solicitud y presupuesto generado en base al kilometraje real en Huamanga.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
              <span>Modificar Ruta</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
            >
              <span>Modificar Carga</span>
            </button>
          </div>
        </div>

        {/* 2. Tarjetas de Resumen: Carga y Ruta */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
          <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Detalle del Transporte
              </span>
              <span className="text-[10px] font-extrabold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full uppercase">
                HU-03
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                {renderVehicleIcon(vehicleCategory)}
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F2449]">{vehicleConfig.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Capacidad de carga: Hasta {vehicleConfig.maxCapacityKg} kg
                </p>
              </div>
            </div>

            <div className="text-xs space-y-1.5 pt-1 text-slate-700">
              <p>
                <b className="font-semibold text-slate-900">Bienes:</b>{" "}
                <span className="italic font-medium">"{draft.description}"</span>
              </p>
              <p>
                <b className="font-semibold text-slate-900">Bultos / Peso aprox.:</b>{" "}
                {draft.packageCount !== null ? `${draft.packageCount} bultos` : "No especificado"} •{" "}
                {draft.approxWeightKg !== null ? `${draft.approxWeightKg} kg` : "No especificado"}
              </p>
              <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>Ayudantes:</span>{" "}
                <span className={draft.needHelpers ? "text-blue-700" : "text-slate-600"}>
                  {draft.needHelpers ? "1 ayudante requerido (+S/ 20.00)" : "Sin ayudantes (S/ 0.00)"}
                </span>
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Itinerario y Distancia
              </span>
              <span className="text-[10px] font-extrabold text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full uppercase">
                HU-04
              </span>
            </div>

            <div className="text-xs space-y-2 text-slate-700">
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5">
                  A
                </span>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Origen</span>
                  <p className="font-semibold text-slate-900 leading-snug">{draft.origin?.address}</p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-orange-600 text-white flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5">
                  B
                </span>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Destino</span>
                  <p className="font-semibold text-slate-900 leading-snug">{draft.destination?.address}</p>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/70 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Distancia Vial</span>
                <span className="text-xs font-black text-blue-700">
                  {distanceKm} km {draft.durationMinutes > 0 && `(~${draft.durationMinutes} min)`}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Fecha y Hora</span>
                <span className="text-xs font-bold text-slate-800">
                  {draft.scheduledDate} a las {draft.scheduledTime}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Tarjeta Principal de Cotización */}
      <div className="bg-white rounded-2xl border-2 border-blue-600/30 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#0F2449]">Desglose Matemático de la Tarifa</h3>
              <p className="text-xs text-slate-500">
                Cálculo: Tarifa Base + (Km × Costo/Km) + Ayudante
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Precio Total Estimado
            </span>
            <span className="text-3xl sm:text-4xl font-black text-[#0F2449]">
              S/ {quote.totalPrice.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-3 text-xs sm:text-sm">
          <div className="flex items-center justify-between py-1 text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span>Tarifa Base ({vehicleConfig.name})</span>
            </div>
            <span className="font-bold text-slate-900">S/ {quote.basePrice.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between py-1 text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              <span>
                Distancia vial recorrida ({distanceKm} km × S/ {vehicleConfig.costPerKm.toFixed(2)}/km)
              </span>
            </div>
            <span className="font-bold text-slate-900">S/ {quote.distancePrice.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between py-1 text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              <span>
                Personal de apoyo para carga ({helpersCount} ayudante{helpersCount !== 1 ? "s" : ""})
              </span>
            </div>
            <span className="font-bold text-slate-900">S/ {quote.helpersPrice.toFixed(2)}</span>
          </div>

          <div className="pt-3 border-t-2 border-slate-100 flex items-center justify-between font-extrabold text-base text-[#0F2449]">
            <span>Total Liquidación Estimada</span>
            <span className="text-xl font-black text-blue-700">S/ {quote.totalPrice.toFixed(2)}</span>
          </div>
        </div>

        {/* 4. Distribución del Pago */}
        <div className="pt-4 border-t border-slate-100">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-3">
            Distribución del Pago Prevista (Modelo Económico CarGoo):
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900">15% Depósito en Plataforma</span>
                <span className="text-[10px] font-extrabold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                  Retención Virtual
                </span>
              </div>
              <p className="text-2xl font-black text-blue-900">S/ {quote.depositAmount.toFixed(2)}</p>
              <p className="text-[11px] text-slate-500 leading-snug">
                Se bloqueará de tu Billetera CarGoo al confirmar para publicar la solicitud a transportistas.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">85% Saldo al Transportista</span>
                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Efectivo
                </span>
              </div>
              <p className="text-2xl font-black text-emerald-900">S/ {quote.cashAmount.toFixed(2)}</p>
              <p className="text-[11px] text-slate-500 leading-snug">
                Monto que pagarás directamente en efectivo al transportista al completar el flete en destino.
              </p>
            </div>
          </div>
        </div>

        {/* 5. Verificación de Saldo en Billetera (HU-07 E2) */}
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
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
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition"
            >
              Recargar Billetera →
            </Link>
          )}
        </div>

        {submitError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {/* 6. Barra de Acciones HU-07 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Al confirmar, la solicitud aparecerá en tiempo real a los transportistas.</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
            >
              ← Modificar Ruta
            </button>

            <button
              type="button"
              onClick={handleConfirmarSolicitud}
              disabled={!hasEnoughBalance || isSubmitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Publicando solicitud...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Confirmar y Publicar (Retener S/ {quote.depositAmount.toFixed(2)})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}