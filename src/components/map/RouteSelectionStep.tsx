"use client";

import React, { useState, useEffect } from "react";
import { useQuote } from "@/context/QuoteContext";
import { GeoPoint } from "@/types/map";
import {
  HUAMANGA_LANDMARKS,
  isWithinHuamangaCoverage,
  getPeruCurrentDateTime,
} from "@/lib/constants/huamanga";
import { getDirectionsRoute, reverseGeocode } from "@/lib/mapbox/directions";
import MapboxRouteMap from "./MapboxRouteMap";
import {
  Calendar,
  Clock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Navigation,
} from "lucide-react";

export default function RouteSelectionStep() {
  const { draft, updateDraft, setStep } = useQuote();

  // Estados locales de ruta y horario inicializados desde QuoteContext
  const [origin, setOrigin] = useState<GeoPoint | null>(
    draft.origin || {
      latitude: HUAMANGA_LANDMARKS[0].latitude,
      longitude: HUAMANGA_LANDMARKS[0].longitude,
      address: HUAMANGA_LANDMARKS[0].address,
    }
  );

  const [destination, setDestination] = useState<GeoPoint | null>(
    draft.destination || {
      latitude: HUAMANGA_LANDMARKS[3].latitude,
      longitude: HUAMANGA_LANDMARKS[3].longitude,
      address: HUAMANGA_LANDMARKS[3].address,
    }
  );

  const [activeSelectionMode, setActiveSelectionMode] = useState<"origin" | "destination">("origin");
  const [distanceKm, setDistanceKm] = useState<number>(draft.distanceKm || 0);
  const [durationMinutes, setDurationMinutes] = useState<number>(draft.durationMinutes || 0);
  const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>(draft.routeCoordinates || []);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Estados de Fecha y Hora (Hora local de Huamanga / Perú)
  const { todayDateStr, currentTimeStr, peruDate } = getPeruCurrentDateTime();
  const defaultFutureHour = String((peruDate.getHours() + 1) % 24).padStart(2, "0");
  const defaultFutureTimeStr = `${defaultFutureHour}:00`;
  const [scheduledDate, setScheduledDate] = useState<string>(draft.scheduledDate || todayDateStr);
  const [scheduledTime, setScheduledTime] = useState<string>(draft.scheduledTime || defaultFutureTimeStr);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Cobertura de origen y destino
  const isOriginInCoverage = origin ? isWithinHuamangaCoverage(origin.latitude, origin.longitude) : true;
  const isDestinationInCoverage = destination ? isWithinHuamangaCoverage(destination.latitude, destination.longitude) : true;

  // 1. Recalcular ruta con Mapbox Directions API al cambiar origen o destino
  useEffect(() => {
    let isMounted = true;

    if (!origin || !destination) {
      Promise.resolve().then(() => {
        if (!isMounted) return;
        setDistanceKm(0);
        setDurationMinutes(0);
        setRouteCoordinates([]);
      });
      return () => {
        isMounted = false;
      };
    }

    if (!isOriginInCoverage || !isDestinationInCoverage) {
      Promise.resolve().then(() => {
        if (!isMounted) return;
        setRouteError("Uno de los puntos seleccionados está fuera del área de cobertura de Huamanga.");
        setDistanceKm(0);
        setDurationMinutes(0);
        setRouteCoordinates([]);
      });
      return () => {
        isMounted = false;
      };
    }

    const calculate = async () => {
      setIsCalculatingRoute(true);
      setRouteError(null);

      try {
        const result = await getDirectionsRoute(
          { longitude: origin.longitude, latitude: origin.latitude },
          { longitude: destination.longitude, latitude: destination.latitude }
        );

        if (isMounted) {
          setDistanceKm(result.distanceKm);
          setDurationMinutes(result.durationMinutes);
          setRouteCoordinates(result.coordinates);
        }
      } catch (err: unknown) {
        if (isMounted) {
          console.error("Error al calcular ruta con Mapbox:", err);
          setRouteError(
            err instanceof Error ? err.message : "No se pudo calcular una ruta viable entre los puntos seleccionados."
          );
          setDistanceKm(0);
          setDurationMinutes(0);
          setRouteCoordinates([]);
        }
      } finally {
        if (isMounted) {
          setIsCalculatingRoute(false);
        }
      }
    };

    calculate();

    return () => {
      isMounted = false;
    };
  }, [origin, destination, isOriginInCoverage, isDestinationInCoverage]);

  // 2. Manejador de clics en el mapa interactivo
  const updatePointByType = async (type: "origin" | "destination", lat: number, lng: number) => {
    const addressName = await reverseGeocode(lng, lat);
    const newPoint: GeoPoint = {
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      address: addressName,
    };

    if (type === "origin") {
      setOrigin(newPoint);
    } else {
      setDestination(newPoint);
    }
  };

  const handleMapClick = async (lat: number, lng: number) => {
    await updatePointByType(activeSelectionMode, lat, lng);
  };

  // 3. Validaciones de cobertura, distancia, fecha y hora
  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!origin) {
      newErrors.origin = "Debes seleccionar un punto de origen.";
    } else if (!isWithinHuamangaCoverage(origin.latitude, origin.longitude)) {
      newErrors.origin = "Fuera de cobertura: El origen debe estar dentro de Huamanga.";
    }

    if (!destination) {
      newErrors.destination = "Debes seleccionar un punto de destino.";
    } else if (!isWithinHuamangaCoverage(destination.latitude, destination.longitude)) {
      newErrors.destination = "Fuera de cobertura: El destino debe estar dentro de Huamanga.";
    }

    if (distanceKm <= 0) {
      newErrors.route = "Es necesario calcular una distancia vial válida entre origen y destino.";
    }

    // Validación de Fecha en Huamanga
    if (!scheduledDate) {
      newErrors.scheduledDate = "Selecciona la fecha del traslado.";
    } else if (scheduledDate < todayDateStr) {
      newErrors.scheduledDate = "La fecha no puede ser anterior al día de hoy en Huamanga.";
    }

    // Validación de Hora en Huamanga
    if (!scheduledTime) {
      newErrors.scheduledTime = "Selecciona la hora del traslado.";
    } else if (scheduledDate === todayDateStr && scheduledTime < currentTimeStr) {
      newErrors.scheduledTime = "La hora del traslado no puede ser anterior a la hora actual.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleBackToCargo = () => {
    // Conservar datos actuales de ruta en QuoteContext al retroceder
    updateDraft({
      origin,
      destination,
      distanceKm,
      durationMinutes,
      routeCoordinates,
      scheduledDate,
      scheduledTime,
    });
    setStep(1);
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    // Guardar en QuoteContext preservando datos de carga y avanzando a la cotización
    updateDraft({
      origin,
      destination,
      distanceKm,
      durationMinutes,
      routeCoordinates,
      scheduledDate,
      scheduledTime,
      isRouteConfigured: true,
      currentStep: 3, // Avanzar hacia el Paso 3 (Cotización)
    });

    setStep(3);
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-5 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-6">
      {/* Encabezado del Paso 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-2">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Paso 2 de 3
          </span>
          <h2 className="text-[22px] sm:text-[26px] font-bold text-[#171717] tracking-[-0.02em]">
            Ruta y horario
          </h2>
        </div>

        <button
          type="button"
          onClick={handleBackToCargo}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-white text-zinc-700 font-semibold text-xs transition shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-zinc-500" />
          <span>Volver a Carga</span>
        </button>
      </div>

      <form onSubmit={handleContinue} className="space-y-7" noValidate>
        {/* Disposición Desktop: Formulario (Izquierda) + Mapa (Derecha) | Móvil: Vertical */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* COLUMNA IZQUIERDA: Formulario de Direcciones y Horario (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            {/* Selector de modo de fijación en el mapa */}
            <div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveSelectionMode("origin")}
                  className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                    activeSelectionMode === "origin"
                      ? "bg-[#171717] text-white shadow-md"
                      : "bg-zinc-50 border border-zinc-200 text-zinc-600 hover:bg-white"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-[#171717] flex items-center justify-center text-[10px] font-black">
                    A
                  </span>
                  <span>Fijar Origen</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSelectionMode("destination")}
                  className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                    activeSelectionMode === "destination"
                      ? "bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-md"
                      : "bg-zinc-50 border border-zinc-200 text-zinc-600 hover:bg-white"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#171717] text-amber-400 flex items-center justify-center text-[10px] font-black">
                    B
                  </span>
                  <span>Fijar Destino</span>
                </button>
              </div>
            </div>

            {/* Input Origen (A) */}
            <div className="p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#171717]">
                  <span className="w-5 h-5 rounded-full bg-[#171717] text-amber-400 flex items-center justify-center text-[10px] font-black">
                    A
                  </span>
                  Punto de Origen *
                </span>
                {isOriginInCoverage ? (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    En cobertura
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">
                    Fuera de cobertura
                  </span>
                )}
              </div>

              <p className="text-xs font-semibold text-zinc-800 line-clamp-2">
                {origin?.address || "Selecciona un punto en el mapa de Huamanga"}
              </p>

              {!isOriginInCoverage && (
                <p className="text-xs text-red-600 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Fuera de cobertura: La ubicación debe estar dentro de Huamanga.
                </p>
              )}

              {errors.origin && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.origin}
                </p>
              )}
            </div>

            {/* Input Destino (B) */}
            <div className="p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#171717]">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center text-[10px] font-black">
                    B
                  </span>
                  Punto de Destino *
                </span>
                {isDestinationInCoverage ? (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    En cobertura
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">
                    Fuera de cobertura
                  </span>
                )}
              </div>

              <p className="text-xs font-semibold text-zinc-800 line-clamp-2">
                {destination?.address || "Selecciona un punto en el mapa de Huamanga"}
              </p>

              {!isDestinationInCoverage && (
                <p className="text-xs text-red-600 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Fuera de cobertura: La ubicación debe estar dentro de Huamanga.
                </p>
              )}

              {errors.destination && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.destination}
                </p>
              )}
            </div>

            {/* Tarjeta Métrica Oscura: Distancia Vial Calculada */}
            <div className="p-5 rounded-3xl bg-[#171717] text-white shadow-[0_12px_30px_rgb(0,0,0,0.12)]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-amber-400" />
                  Distancia vial calculada
                </span>
                {isCalculatingRoute && (
                  <span className="text-[11px] font-semibold text-amber-400 animate-pulse">
                    Calculando...
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold tracking-tight text-white">
                  {distanceKm > 0 ? `${distanceKm} km` : "--"}
                </span>
                {durationMinutes > 0 && (
                  <span className="text-xs font-semibold text-amber-400 bg-amber-400/15 px-2.5 py-0.5 rounded-full">
                    ~{durationMinutes} min estimados
                  </span>
                )}
              </div>

              {routeError && (
                <p className="text-xs text-red-400 mt-2.5 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {routeError}
                </p>
              )}
            </div>

            {/* Selección de Fecha y Hora del Traslado */}
            <div className="p-4 rounded-2xl bg-white border border-zinc-200/80 shadow-[0_4px_16px_rgb(0,0,0,0.03)]">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-7 h-7 rounded-full bg-amber-400/20 text-amber-700 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </span>
                <p className="text-[13px] font-bold text-[#171717]">
                  Fecha y hora del traslado
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                    Fecha del Servicio *
                  </label>
                  <div className="relative">
                    <Calendar className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      min={todayDateStr}
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full pl-11 pr-3 py-3.5 rounded-2xl border border-zinc-200 bg-zinc-50/70 focus:bg-white text-sm text-[#171717] font-bold focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/10 transition cursor-pointer"
                    />
                  </div>
                  {errors.scheduledDate && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.scheduledDate}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                    Hora de Salida *
                  </label>
                  <div className="relative">
                    <Clock className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="time"
                      min={scheduledDate === todayDateStr ? currentTimeStr : undefined}
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-full pl-11 pr-3 py-3.5 rounded-2xl border border-zinc-200 bg-zinc-50/70 focus:bg-white text-sm text-[#171717] font-bold focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/10 transition cursor-pointer"
                    />
                  </div>
                  {errors.scheduledTime && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.scheduledTime}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: Mapa Interactivo Mapbox (7 cols) */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex-1 min-h-[380px] sm:min-h-[480px]">
              <MapboxRouteMap
                origin={origin}
                destination={destination}
                routeCoordinates={routeCoordinates}
                activeMode={activeSelectionMode}
                onMapClick={handleMapClick}
                onOriginDrag={(lat, lng) => updatePointByType("origin", lat, lng)}
                onDestinationDrag={(lat, lng) => updatePointByType("destination", lat, lng)}
                className="h-full"
              />
            </div>
          </div>
        </div>

        {/* Botón de continuidad */}
        <div className="flex justify-end pt-4 border-t border-zinc-100">
          <button
            type="submit"
            disabled={isCalculatingRoute || distanceKm <= 0 || !isOriginInCoverage || !isDestinationInCoverage}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-full font-semibold text-[14px] flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99] cursor-pointer ${
              isCalculatingRoute || distanceKm <= 0 || !isOriginInCoverage || !isDestinationInCoverage
                ? "bg-zinc-200 text-zinc-400 cursor-not-allowed shadow-none"
                : "bg-[#171717] hover:bg-zinc-800 text-white shadow-black/10"
            }`}
          >
            <span>Ver Cotización</span>
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </button>
        </div>
      </form>
    </div>
  );
}
