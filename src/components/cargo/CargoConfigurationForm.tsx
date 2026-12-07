"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useQuote } from "@/context/QuoteContext";
import { VehicleCategory, MVP_VEHICLE_CATEGORIES } from "@/types/vehicle";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { supabase } from "@/lib/supabase/client";
import { AvailableCarrier } from "@/types/service";
import CargoPhotoUpload from "@/components/cargo/CargoPhotoUpload";
import CarrierGalleryDialog from "@/components/cargo/CarrierGalleryDialog";
import InfoHint from "@/components/ui/InfoHint";
import {
  AVATAR_BUCKET,
  VEHICLE_PHOTOS_BUCKET,
  getStoragePublicUrl,
} from "@/lib/photos/validation";
import {
  Truck,
  Car,
  Users,
  User,
  UserCheck,
  AlertCircle,
  ArrowRight,
  Radio,
  Timer,
  Star,
  Check,
  Images,
  Motorbike,
} from "lucide-react";

const WAIT_PRESETS = [30, 45, 60, 90, 120];

export default function CargoConfigurationForm() {
  const { draft, updateDraft, setStep } = useQuote();

  // Estados locales inicializados desde QuoteContext para conservar datos al regresar
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>(
    draft.vehicleCategory || "camioneta"
  );
  const [description, setDescription] = useState<string>(draft.description || "");
  const [needHelpers, setNeedHelpers] = useState<boolean>(draft.needHelpers ?? false);
  const [packageCount, setPackageCount] = useState<string>(
    draft.packageCount !== null && draft.packageCount !== undefined
      ? String(draft.packageCount)
      : ""
  );
  const [approxWeightKg, setApproxWeightKg] = useState<string>(
    draft.approxWeightKg !== null && draft.approxWeightKg !== undefined
      ? String(draft.approxWeightKg)
      : ""
  );

  // Errores de validación
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Transportistas activos en este momento
  const [availableCarriers, setAvailableCarriers] = useState<AvailableCarrier[]>([]);
  const [carriersLoading, setCarriersLoading] = useState(true);
  const [galleryCarrier, setGalleryCarrier] = useState<AvailableCarrier | null>(null);

  // Tiempo de espera personalizado (30 min a 24 h)
  const [showCustomWait, setShowCustomWait] = useState(
    !WAIT_PRESETS.includes(draft.waitMinutes ?? 30)
  );
  const [customWait, setCustomWait] = useState(String(draft.waitMinutes ?? 30));

  useEffect(() => {
    let active = true;

    const loadCarriers = async () => {
      const { data, error } = await supabase.rpc("transportistas_disponibles");
      if (!active) return;
      if (!error && data) {
        setAvailableCarriers(data as AvailableCarrier[]);
      } else {
        setAvailableCarriers([]);
      }
      setCarriersLoading(false);
    };

    void loadCarriers();
    const interval = setInterval(loadCarriers, 60000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const carriersForCategory = useMemo(
    () => availableCarriers.filter((c) => c.categoria === vehicleCategory),
    [availableCarriers, vehicleCategory]
  );

  const selectedCarrierIds = useMemo(() => {
    const currentIds = carriersForCategory.map((c) => c.transportista_id);
    if (draft.allowedCarrierIds === null) return currentIds;
    const currentSet = new Set(currentIds);
    return draft.allowedCarrierIds.filter((id) => currentSet.has(id));
  }, [draft.allowedCarrierIds, carriersForCategory]);

  const toggleCarrierVisibility = (id: string) => {
    const allIds = carriersForCategory.map((c) => c.transportista_id);
    const next = selectedCarrierIds.includes(id)
      ? selectedCarrierIds.filter((carrierId) => carrierId !== id)
      : [...selectedCarrierIds, id];

    if (next.length === 0) {
      setErrors((prev) => ({
        ...prev,
        carriers:
          "Permite al menos un transportista. Si no seleccionas a nadie, la solicitud se mostrará a todos los activos.",
      }));
      return;
    }

    updateDraft({
      allowedCarrierIds: next.length === allIds.length ? null : next,
    });
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.carriers;
      return copy;
    });
  };

  const waitMinutes = draft.waitMinutes ?? 30;

  const handleCustomWaitChange = (raw: string) => {
    setCustomWait(raw);
    const parsed = Number(raw);

    if (!raw.trim() || Number.isNaN(parsed)) {
      setErrors((prev) => ({
        ...prev,
        waitMinutes: "Ingresa un número entero de minutos válido.",
      }));
      return;
    }

    if (parsed < 30 || parsed > 1440) {
      setErrors((prev) => ({
        ...prev,
        waitMinutes: "El tiempo de espera debe estar entre 30 y 1440 minutos (24 horas).",
      }));
      return;
    }

    updateDraft({ waitMinutes: Math.round(parsed) });
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.waitMinutes;
      return copy;
    });
  };

  // Sincronizar si draft cambia externamente
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (draft.vehicleCategory) setVehicleCategory(draft.vehicleCategory);
      if (draft.description) setDescription(draft.description);
      if (draft.needHelpers !== undefined) setNeedHelpers(draft.needHelpers);
      if (draft.packageCount !== null && draft.packageCount !== undefined) {
        setPackageCount(String(draft.packageCount));
      }
      if (draft.approxWeightKg !== null && draft.approxWeightKg !== undefined) {
        setApproxWeightKg(String(draft.approxWeightKg));
      }
      if (!WAIT_PRESETS.includes(draft.waitMinutes ?? 30)) {
        setShowCustomWait(true);
        setCustomWait(String(draft.waitMinutes ?? 30));
      }
    });
    return () => {
      active = false;
    };
  }, [draft]);

  // Capacidad máxima de la categoría actualmente seleccionada
  const selectedConfig = VEHICLE_CONFIGS[vehicleCategory];
  const parsedWeight = approxWeightKg.trim() !== "" ? Number(approxWeightKg) : null;
  const isOverweight =
    parsedWeight !== null &&
    !isNaN(parsedWeight) &&
    parsedWeight > selectedConfig.maxCapacityKg;

  // Manejo del cambio de categoría verificando compatibilidad de peso inmediato
  const handleSelectCategory = (cat: VehicleCategory) => {
    setVehicleCategory(cat);
    const targetConfig = VEHICLE_CONFIGS[cat];
    const weightNum = approxWeightKg.trim() !== "" ? Number(approxWeightKg) : null;

    if (weightNum !== null && !isNaN(weightNum) && weightNum > targetConfig.maxCapacityKg) {
      setErrors((prev) => ({
        ...prev,
        approxWeightKg: `El peso ingresado (${weightNum} kg) supera la capacidad máxima de ${targetConfig.name} (${targetConfig.maxCapacityKg} kg). Selecciona un vehículo de mayor capacidad o ajusta el peso.`,
      }));
      updateDraft({ vehicleCategory: cat, allowedCarrierIds: null, isCargoConfigured: false });
    } else {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.vehicleCategory;
        delete copy.carriers;
        if (weightNum !== null && weightNum <= targetConfig.maxCapacityKg) {
          delete copy.approxWeightKg;
        }
        return copy;
      });
      updateDraft({ vehicleCategory: cat, allowedCarrierIds: null });
    }
  };

  // Icono dinámico según modalidad
  const renderVehicleIcon = (cat: VehicleCategory, isSelected: boolean) => {
    const iconClass = `w-6 h-6 ${isSelected ? "text-amber-400" : "text-zinc-500"}`;
    switch (cat) {
      case "moto":
        return <Motorbike className={iconClass} />;
      case "auto":
        return <Car className={iconClass} />;
      case "camioneta":
      default:
        return <Truck className={iconClass} />;
    }
  };

  // Validaciones de peso y capacidad
  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    // 1. Modalidad obligatoria
    if (!vehicleCategory) {
      newErrors.vehicleCategory = "Debes seleccionar una modalidad de vehículo.";
    }

    // 2. Descripción de carga obligatoria
    if (!description.trim()) {
      newErrors.description = "Por favor describe los bienes o carga que deseas transportar.";
    } else if (description.trim().length < 5) {
      newErrors.description = "La descripción debe tener al menos 5 caracteres descriptivos.";
    }

    // 3. Foto de carga obligatoria
    if (!draft.cargoPhotoPath) {
      newErrors.cargoPhotoPath = "Por favor agrega una foto de la carga.";
    }

    // 4. Cantidad de bultos (opcional, pero no negativa si se ingresa)
    if (packageCount.trim() !== "") {
      const parsedPackages = Number(packageCount);
      if (isNaN(parsedPackages) || !Number.isInteger(parsedPackages) || parsedPackages < 0) {
        newErrors.packageCount = "Ingresa un número entero válido mayor o igual a 0.";
      }
    }

    // 4. Peso aproximado (opcional, pero si se ingresa no puede ser negativo ni superar la capacidad máxima)
    if (approxWeightKg.trim() !== "") {
      const parsedWeightNum = Number(approxWeightKg);
      if (isNaN(parsedWeightNum) || parsedWeightNum < 0) {
        newErrors.approxWeightKg = "El peso estimado no puede ser un número negativo.";
      } else if (parsedWeightNum > selectedConfig.maxCapacityKg) {
        newErrors.approxWeightKg = `El peso estimado (${parsedWeightNum} kg) supera la capacidad máxima de ${selectedConfig.name} (${selectedConfig.maxCapacityKg} kg). Selecciona un vehículo de mayor capacidad (como Camioneta) o reduce el peso.`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const cleanPackages =
      packageCount.trim() !== "" ? Math.round(Number(packageCount)) : null;
    const cleanWeight =
      approxWeightKg.trim() !== "" ? Number(approxWeightKg) : null;

    const parsedWait = showCustomWait ? Number(customWait) : waitMinutes;
    if (!Number.isFinite(parsedWait) || parsedWait < 30 || parsedWait > 1440) {
      setErrors((prev) => ({
        ...prev,
        waitMinutes:
          "El tiempo de espera debe estar entre 30 minutos y 1440 minutos (24 horas).",
      }));
      return;
    }
    const effectiveWaitMinutes = Math.round(parsedWait);

    const effectiveAllowedCarrierIds =
      carriersForCategory.length > 0 &&
      selectedCarrierIds.length < carriersForCategory.length
        ? selectedCarrierIds
        : null;

    // Guardar temporalmente en QuoteContext
    updateDraft({
      vehicleCategory,
      description: description.trim(),
      needHelpers,
      helpersCount: needHelpers ? 1 : 0,
      packageCount: cleanPackages,
      approxWeightKg: cleanWeight,
      allowedCarrierIds: effectiveAllowedCarrierIds,
      waitMinutes: effectiveWaitMinutes,
      isCargoConfigured: true,
      currentStep: 2, // Avanzar hacia Paso 2 (Ruta y Direcciones)
    });

    setStep(2);
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-5 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      {/* Encabezado del Paso 1 */}
      <div className="pb-5 mb-6 border-b border-zinc-100">
        <h2 className="text-[22px] sm:text-[26px] font-bold text-[#171717] tracking-[-0.02em]">
          ¿Qué deseas transportar?
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-7" noValidate>
        {/* A. MODALIDAD DEL VEHÍCULO */}
        <section>
          <div className="flex items-center gap-1.5 mb-2.5">
            <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
              Vehículo
            </label>
            <InfoHint title="Modalidades y tarifas">
              <p>
                Cada modalidad tiene una capacidad máxima y una tarifa base que
                cubre los trayectos cortos.
              </p>
              <ul className="space-y-1">
                <li>
                  <strong className="text-[#171717]">Moto:</strong> hasta 100 kg
                  · desde S/ 5 + S/ 3/km
                </li>
                <li>
                  <strong className="text-[#171717]">Auto:</strong> hasta 250 kg
                  · desde S/ 10 + S/ 4/km
                </li>
                <li>
                  <strong className="text-[#171717]">Camioneta:</strong> hasta
                  1500 kg · desde S/ 50 + S/ 5/km
                </li>
              </ul>
            </InfoHint>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {MVP_VEHICLE_CATEGORIES.map((cat) => {
              const config = VEHICLE_CONFIGS[cat];
              const isSelected = vehicleCategory === cat;

              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => handleSelectCategory(cat)}
                  aria-pressed={isSelected}
                  className={`p-4 rounded-2xl text-left transition-all duration-200 relative cursor-pointer ${
                    isSelected
                      ? "bg-[#171717] text-white shadow-[0_10px_24px_rgb(0,0,0,0.14)] ring-2 ring-amber-400/50"
                      : "bg-white border border-zinc-200 hover:border-amber-300 text-[#171717]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? "bg-white/10"
                          : "bg-zinc-50 border border-zinc-200/70"
                      }`}
                    >
                      {renderVehicleIcon(cat, isSelected)}
                    </div>

                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-amber-400 text-[#171717] flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-3 text-[14px] font-bold ${
                      isSelected ? "text-white" : "text-[#171717]"
                    }`}
                  >
                    {config.name}
                  </p>

                  <div
                    className={`mt-1 flex items-center justify-between text-[11px] font-semibold ${
                      isSelected ? "text-zinc-400" : "text-zinc-500"
                    }`}
                  >
                    <span>Hasta {config.maxCapacityKg} kg</span>
                    <span
                      className={
                        isSelected ? "text-amber-300" : "text-amber-700"
                      }
                    >
                      Desde S/ {config.baseFare}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {errors.vehicleCategory && (
            <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              {errors.vehicleCategory}
            </p>
          )}
        </section>

        {/* B. TRANSPORTISTAS, VISIBILIDAD Y ESPERA */}
        <section className="rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-emerald-600" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Transportistas
              </span>
              <span className="text-[11px] font-semibold text-zinc-400">
                {carriersLoading
                  ? "consultando..."
                  : `${carriersForCategory.length} activos`}
              </span>
              <InfoHint title="Quién verá tu solicitud">
                <p>
                  Solo los transportistas activos de la modalidad elegida pueden
                  ver y aceptar tu solicitud.
                </p>
                <p>
                  Si no seleccionas a nadie, la verán todos los activos. Si
                  eliges algunos, solo ellos podrán aceptarla.
                </p>
                <p>
                  Si nadie acepta antes del tiempo de espera, la solicitud se
                  cancela y el adelanto vuelve a tu saldo.
                </p>
              </InfoHint>
            </div>

            {!carriersLoading &&
              carriersForCategory.length > 0 &&
              selectedCarrierIds.length < carriersForCategory.length && (
                <button
                  type="button"
                  onClick={() => updateDraft({ allowedCarrierIds: null })}
                  className="text-[11px] font-bold text-amber-700 hover:text-amber-900 cursor-pointer"
                >
                  Permitir a todos
                </button>
              )}
          </div>

          {carriersLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[0, 1].map((item) => (
                <div
                  key={item}
                  className="h-14 rounded-xl bg-white/70 border border-zinc-200 animate-pulse"
                />
              ))}
            </div>
          ) : carriersForCategory.length === 0 ? (
            <p className="text-[12px] text-amber-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              No hay transportistas activos para esta modalidad ahora.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {carriersForCategory.map((carrier) => {
                const isChecked = selectedCarrierIds.includes(
                  carrier.transportista_id
                );
                const avatarUrl = getStoragePublicUrl(
                  AVATAR_BUCKET,
                  carrier.avatar_path
                );
                const photoUrls = (carrier.foto_paths || [])
                  .map((path) => getStoragePublicUrl(VEHICLE_PHOTOS_BUCKET, path))
                  .filter((url): url is string => Boolean(url));
                const rating = Number(carrier.promedio_calificacion || 0);

                return (
                  <div
                    key={carrier.transportista_id}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border bg-white transition ${
                      isChecked ? "border-emerald-300" : "border-zinc-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        toggleCarrierVisibility(carrier.transportista_id)
                      }
                      aria-pressed={isChecked}
                      aria-label={`Permitir a ${carrier.full_name}`}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                        isChecked
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-zinc-300 bg-white hover:border-emerald-400"
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5" />}
                    </button>

                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={carrier.full_name}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center shrink-0">
                        <User className="w-3.5 h-3.5" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold text-zinc-900 truncate">
                        {carrier.full_name}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                        {rating.toFixed(1)} · {carrier.marca} {carrier.modelo}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setGalleryCarrier(carrier)}
                      aria-label={`Ver fotos de ${carrier.full_name}`}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-zinc-200 text-[10px] font-bold text-zinc-600 hover:border-amber-300 hover:text-amber-700 transition shrink-0 cursor-pointer"
                    >
                      <Images className="w-3 h-3" />
                      {photoUrls.length}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {errors.carriers && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              {errors.carriers}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-zinc-200/70">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500 mr-1">
              <Timer className="w-3.5 h-3.5" />
              Espera
            </span>

            {WAIT_PRESETS.map((minutes) => (
              <button
                type="button"
                key={minutes}
                onClick={() => {
                  setShowCustomWait(false);
                  setCustomWait(String(minutes));
                  updateDraft({ waitMinutes: minutes });
                  setErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.waitMinutes;
                    return copy;
                  });
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  !showCustomWait && waitMinutes === minutes
                    ? "bg-[#171717] border-[#171717] text-white"
                    : "bg-white border-zinc-200 text-zinc-700 hover:border-amber-300"
                }`}
              >
                {minutes < 60 ? `${minutes} min` : `${minutes / 60} h`}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setShowCustomWait(true);
                setCustomWait(String(waitMinutes));
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.waitMinutes;
                  return copy;
                });
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                showCustomWait
                  ? "bg-[#171717] border-[#171717] text-white"
                  : "bg-white border-zinc-200 text-zinc-700 hover:border-amber-300"
              }`}
            >
              Personalizado
            </button>

            {showCustomWait && (
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  min={30}
                  max={1440}
                  step={1}
                  value={customWait}
                  onChange={(event) => handleCustomWaitChange(event.target.value)}
                  className="w-20 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-[11px] font-bold text-[#171717] focus:outline-none focus:border-[#171717]"
                  aria-label="Minutos de espera personalizados"
                />
                <span className="text-[11px] font-semibold text-zinc-500">min</span>
              </span>
            )}
          </div>

          {errors.waitMinutes && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              {errors.waitMinutes}
            </p>
          )}
        </section>

        {/* C. DESCRIPCIÓN Y FOTO DE LA CARGA */}
        <section>
          <div className="flex items-center gap-1.5 mb-2">
            <label
              htmlFor="cargo-description"
              className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider"
            >
              Describe tu carga *
            </label>
            <InfoHint title="¿Cómo describir tu carga?">
              <p>
                Indica qué llevas y cuánto espacio ocupa: muebles, cajas,
                electrodomésticos, etc.
              </p>
              <p>
                También puedes adjuntar una foto. El transportista la verá antes
                de aceptar y sabrá cómo preparar la unidad.
              </p>
            </InfoHint>
          </div>

          <textarea
            id="cargo-description"
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.description;
                  return copy;
                });
              }
            }}
            placeholder="Ej. 1 refrigeradora, 1 cama de 2 plazas y 4 cajas con vajilla..."
            className={`w-full p-4 rounded-2xl border text-[14px] text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all resize-none placeholder:text-zinc-400 ${
              errors.description
                ? "border-red-400 bg-red-50/30 focus:border-red-500"
                : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
            }`}
          />

          {errors.description && (
            <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errors.description}
            </p>
          )}

          <div className="mt-3">
            <CargoPhotoUpload
                value={draft.cargoPhotoPath ?? null}
                onChange={(path) => {
                  updateDraft({ cargoPhotoPath: path });
                  if (errors.cargoPhotoPath) {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.cargoPhotoPath;
                      return copy;
                    });
                  }
                }}
            />

            {errors.cargoPhotoPath && (
                <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errors.cargoPhotoPath}
                </p>
            )}
          </div>
        </section>

        {/* D. AYUDANTE DE CARGA */}
        <section className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-zinc-200/80 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-400/15 text-amber-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-bold text-[#171717]">
              Ayudante de carga
            </span>
            <InfoHint title="Ayudante de carga">
              <p>
                Al pedir un ayudante, el transportista sabrá que necesitas apoyo
                para cargar o descargar los bienes.
              </p>
              <p>
                El ayudante{" "}
                <strong className="text-[#171717]">
                  no tiene costo adicional
                </strong>
                . No se puede garantizar disponibilidad, por eso no se cobra.
              </p>
              <p>
                El transportista coordinará el apoyo según su unidad y el
                personal disponible.
              </p>
            </InfoHint>
          </div>

          <button
            type="button"
            onClick={() => setNeedHelpers((prev) => !prev)}
            aria-pressed={needHelpers}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-bold transition shrink-0 cursor-pointer ${
              needHelpers
                ? "bg-[#171717] text-amber-300"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>{needHelpers ? "Solicitado" : "Pedir ayudante"}</span>
          </button>
        </section>

        {/* E. BOTÓN DE ACCIÓN */}
        <div className="flex justify-end pt-2 border-t border-zinc-100">
          <button
            type="submit"
            className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#171717] hover:bg-zinc-800 text-white font-semibold text-[14px] flex items-center justify-center gap-2 shadow-lg shadow-black/10 transition-all active:scale-[0.99] cursor-pointer"
          >
            <span>Continuar</span>
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </button>
        </div>
      </form>

      <CarrierGalleryDialog
        key={galleryCarrier?.vehiculo_id ?? "carrier-gallery"}
        carrier={galleryCarrier}
        onClose={() => setGalleryCarrier(null)}
      />
    </div>
  );
}
