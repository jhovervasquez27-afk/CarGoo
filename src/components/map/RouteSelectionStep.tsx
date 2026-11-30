"use client";

import React, { useState, useEffect } from "react";
import { useQuote } from "@/context/QuoteContext";
import { GeoPoint } from "@/types/map";
import {
  HUAMANGA_CENTER,
  HUAMANGA_LANDMARKS,
  isWithinHuamangaCoverage,
  getPeruCurrentDateTime,
} from "@/lib/constants/huamanga";
import { getDirectionsRoute, reverseGeocode } from "@/lib/mapbox/directions";
import MapboxRouteMap from "./MapboxRouteMap";
import {
  MapPin,
  Calendar,
  Clock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Navigation,
  Compass,
  RotateCcw,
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
    if (!origin || !destination) {
      setDistanceKm(0);
      setDurationMinutes(0);
      setRouteCoordinates([]);
      return;
    }

    if (!isOriginInCoverage || !isDestinationInCoverage) {
      setRouteError("Uno de los puntos seleccionados está fuera del área de cobertura de Huamanga.");
      setDistanceKm(0);
      setDurationMinutes(0);
      setRouteCoordinates([]);
      return;
    }

    let isMounted = true;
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

  // 3. Selección directa desde puntos de referencia conocidos
  const handleSelectLandmark = (landmark: typeof HUAMANGA_LANDMARKS[0], type: "origin" | "destination") => {
    const point: GeoPoint = {
      latitude: landmark.latitude,
      longitude: landmark.longitude,
      address: landmark.address,
    };
    if (type === "origin") {
      setOrigin(point);
    } else {
      setDestination(point);
    }
  };

  // 4. Validaciones de HU-04 (Cobertura, Distancia, Fecha y Hora)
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
    // Conservar datos actuales de HU-04 en QuoteContext al retroceder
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

    // Guardar en QuoteContext preservando datos de HU-03 y avanzando hacia HU-05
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
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-7">
      {/* Encabezado del Paso 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            <span>Paso 2 de 3 • Release 1 (HU-04)</span>
          </div>
          <h2 className="text-2xl font-black text-[#0F2449]">
            Direcciones, Ruta Vial y Fecha
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Fija el origen y destino en el mapa de Huamanga para trazar la ruta vial y calcular el kilometraje con Mapbox.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBackToCargo}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs transition shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
          <span>Volver a Carga (HU-03)</span>
        </button>
      </div>

      <form onSubmit={handleContinue} className="space-y-6" noValidate>
        {/* Disposición Desktop: Formulario (Izquierda) + Mapa (Derecha) | Móvil: Vertical */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* COLUMNA IZQUIERDA: Formulario de Direcciones, Atajos y Horario (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            {/* Selector de modo de fijación en el mapa */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Modo de Selección en Mapa:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSelectionMode("origin")}
                  className={`p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-2 transition ${
                    activeSelectionMode === "origin"
                      ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">A</span>
                  <span>Fijar Origen</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSelectionMode("destination")}
                  className={`p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-2 transition ${
                    activeSelectionMode === "destination"
                      ? "border-orange-600 bg-orange-50 text-orange-700 shadow-sm"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-orange-600 text-white flex items-center justify-center text-[10px]">B</span>
                  <span>Fijar Destino</span>
                </button>
              </div>
            </div>

            {/* Input Origen (A) */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">A</span>
                  Punto de Origen *
                </span>
                {isOriginInCoverage ? (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                    En cobertura
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                    Fuera de cobertura
                  </span>
                )}
              </div>

              <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                {origin?.address || "Selecciona un punto en el mapa de Huamanga"}
              </p>

              {!isOriginInCoverage && (
                <p className="text-xs text-red-600 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Fuera de cobertura: La ubicación seleccionada debe estar dentro de Huamanga.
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
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-800">
                  <span className="w-5 h-5 rounded-full bg-orange-600 text-white flex items-center justify-center text-[10px]">B</span>
                  Punto de Destino *
                </span>
                {isDestinationInCoverage ? (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                    En cobertura
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                    Fuera de cobertura
                  </span>
                )}
              </div>

              <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                {destination?.address || "Selecciona un punto en el mapa de Huamanga"}
              </p>

              {!isDestinationInCoverage && (
                <p className="text-xs text-red-600 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Fuera de cobertura: La ubicación seleccionada debe estar dentro de Huamanga.
                </p>
              )}

              {errors.destination && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.destination}
                </p>
              )}
            </div>

            {/* Puntos de Referencia / Atajos Populares en Huamanga */}
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                Atajos en Huamanga para {activeSelectionMode === "origin" ? "Origen (A)" : "Destino (B)"}:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {HUAMANGA_LANDMARKS.slice(0, 4).map((lm) => (
                  <button
                    type="button"
                    key={lm.name}
                    onClick={() => handleSelectLandmark(lm, activeSelectionMode)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                  >
                    {lm.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Tarjeta Métrica: Distancia Vial Calculada (Mapbox Directions) */}
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-blue-600" />
                  Distancia Vial Calculada:
                </span>
                {isCalculatingRoute && (
                  <span className="text-[11px] font-semibold text-blue-600 animate-pulse">
                    Calculando con Mapbox...
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-black text-[#0F2449]">
                  {distanceKm > 0 ? `${distanceKm} km` : "--"}
                </span>
                {durationMinutes > 0 && (
                  <span className="text-xs font-bold text-slate-600">
                    (~{durationMinutes} min estim.)
                  </span>
                )}
              </div>

              {routeError && (
                <p className="text-xs text-red-600 mt-2 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {routeError}
                </p>
              )}
            </div>

            {/* Selección de Fecha y Hora del Traslado */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Fecha del Servicio *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    min={todayDateStr}
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-600 transition"
                  />
                </div>
                {errors.scheduledDate && (
                  <p className="text-[11px] text-red-600 mt-1">{errors.scheduledDate}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Hora de Salida *
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="time"
                    min={scheduledDate === todayDateStr ? currentTimeStr : undefined}
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-600 transition"
                  />
                </div>
                {errors.scheduledTime && (
                  <p className="text-[11px] text-red-600 mt-1">{errors.scheduledTime}</p>
                )}
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: Mapa Interactivo Mapbox (7 cols) */}
          <div className="lg:col-span-7 flex flex-col">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Visor de Mapa Mapbox (Huamanga):
            </label>
            <div className="flex-1 min-h-[380px] sm:min-h-[460px]">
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

        {/* Notificación y Botón de Continuidad hacia HU-05 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Distancia y ruta vial sincronizadas en tiempo real con Mapbox GL.</span>
          </div>

          <button
            type="submit"
            disabled={isCalculatingRoute || distanceKm <= 0 || !isOriginInCoverage || !isDestinationInCoverage}
            className={`w-full sm:w-auto px-7 py-3 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] ${
              isCalculatingRoute || distanceKm <= 0 || !isOriginInCoverage || !isDestinationInCoverage
                ? "bg-slate-400 cursor-not-allowed"
                : "bg-[#0F2449] hover:bg-[#1E3A8A]"
            }`}
          >
            <span>Guardar Ruta y Continuar a Cotización</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
