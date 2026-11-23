"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useQuote } from "@/context/QuoteContext";
import CargoConfigurationForm from "@/components/cargo/CargoConfigurationForm";
import RouteSelectionStep from "@/components/map/RouteSelectionStep";
import QuoteSummaryStep from "@/components/quote/QuoteSummaryStep";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import {
  Package,
  MapPin,
  Calculator,
  CheckCircle2,
  ArrowLeft,
  Truck,
  Car,
  Bike,
  Scale,
  Users,
  Info,
  ShieldAlert,
} from "lucide-react";

export default function QuoteClient() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { draft, setStep } = useQuote();

  // Protección del lado del cliente por rol
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/login?redirect=/quote");
      } else if (user.role === "transportista") {
        router.replace("/carrier/vehicle");
      }
    }
  }, [user, authLoading, router]);

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-blue-600 mb-3" />
        <p className="text-sm font-semibold text-slate-600">Verificando sesión...</p>
      </div>
    );
  }

  if (!user || user.role === "transportista") {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <p className="text-sm font-bold text-slate-700">Redirigiendo a tu panel correspondiente...</p>
      </div>
    );
  }

  const currentStep = draft.currentStep || 1;
  const vehicleConfig = VEHICLE_CONFIGS[draft.vehicleCategory] || VEHICLE_CONFIGS.camioneta;

  // Validación de incompatibilidad de peso en el orquestador
  const isWeightIncompatible =
    draft.approxWeightKg !== null &&
    draft.approxWeightKg !== undefined &&
    draft.approxWeightKg > vehicleConfig.maxCapacityKg;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12 space-y-8">
      {/* 1. Encabezado principal */}
      <div>
        <span className="text-xs font-bold text-orange-600 uppercase tracking-widest block mb-1">
          Solicitud de Transporte • Huamanga
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#0F2449]">
          Cotización y Configuración de Flete
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Configura los detalles de tu carga, indica los puntos de traslado y obtén tu presupuesto instantáneo.
        </p>
      </div>

      {/* 2. Barra de Progreso Multi-Paso (HU-03, HU-04, HU-05) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Paso 1: Configuración de Carga */}
          <div
            onClick={() => setStep(1)}
            className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
              currentStep === 1
                ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-500/20"
                : isWeightIncompatible
                ? "border-red-300 bg-red-50/50 hover:bg-red-50"
                : draft.isCargoConfigured
                ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/60"
                : "border-slate-200 bg-white"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                currentStep === 1
                  ? "bg-blue-600 text-white"
                  : isWeightIncompatible
                  ? "bg-red-600 text-white"
                  : draft.isCargoConfigured
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {isWeightIncompatible ? (
                "!"
              ) : draft.isCargoConfigured && currentStep !== 1 ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                "1"
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                HU-03 • {isWeightIncompatible ? "Atención" : "Activo"}
              </span>
              <p className="text-xs font-extrabold text-[#0F2449] truncate">
                Configuración de Carga
              </p>
            </div>
          </div>

          {/* Paso 2: Origen y Destino (HU-04) */}
          <div
            onClick={() => {
              if (draft.isCargoConfigured && !isWeightIncompatible) setStep(2);
            }}
            className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
              currentStep === 2
                ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-500/20 cursor-pointer"
                : draft.isRouteConfigured && !isWeightIncompatible
                ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/60 cursor-pointer"
                : draft.isCargoConfigured && !isWeightIncompatible
                ? "border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                : "border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                currentStep === 2
                  ? "bg-blue-600 text-white"
                  : draft.isRouteConfigured && !isWeightIncompatible
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {draft.isRouteConfigured && currentStep !== 2 && !isWeightIncompatible ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                "2"
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                HU-04 • Activo
              </span>
              <p className="text-xs font-extrabold text-[#0F2449] truncate">
                Origen y Destino (Ruta)
              </p>
            </div>
          </div>

          {/* Paso 3: Cotización (HU-05) */}
          <div
            onClick={() => {
              if (draft.isRouteConfigured && !isWeightIncompatible) setStep(3);
            }}
            className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
              currentStep === 3
                ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-500/20 cursor-pointer"
                : draft.isRouteConfigured && !isWeightIncompatible
                ? "border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                : "border-slate-100 bg-slate-50/60 opacity-60 cursor-not-allowed"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                currentStep === 3
                  ? "bg-blue-600 text-white"
                  : draft.isRouteConfigured && !isWeightIncompatible
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-200 text-slate-500"
              }`}
            >
              {draft.isRouteConfigured && currentStep === 3 ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                "3"
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                HU-05 • Cotización
              </span>
              <p className="text-xs font-extrabold text-slate-700 truncate">
                Cotización Automática
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Renderizado del paso activo */}
      {currentStep === 1 && <CargoConfigurationForm />}

      {currentStep === 2 && (
        <div className="space-y-6">
          {/* Tarjeta Resumen Compacto de la Carga Configurada en HU-03 */}
          <div className="bg-white rounded-2xl border border-blue-200 p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-[#0F2449]">
                      Carga: {vehicleConfig.name}
                    </h3>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                      HU-03 Lista
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                    "{draft.description}" • {draft.needHelpers ? "Con ayudantes" : "Sin ayudantes"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                <span>Modificar carga</span>
              </button>
            </div>
          </div>

          {/* Formulario y Mapa Interactivo de Direcciones y Distancia (HU-04) */}
          <RouteSelectionStep />
        </div>
      )}

      {currentStep === 3 && <QuoteSummaryStep />}
    </div>
  );
}
