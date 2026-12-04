"use client";

import React, { useState, useEffect } from "react";
import { useQuote } from "@/context/QuoteContext";
import { VehicleCategory, MVP_VEHICLE_CATEGORIES } from "@/types/vehicle";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import {
  Truck,
  Car,
  Bike,
  Package,
  Scale,
  Users,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Info,
} from "lucide-react";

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
      updateDraft({ vehicleCategory: cat, isCargoConfigured: false });
    } else {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.vehicleCategory;
        if (weightNum !== null && weightNum <= targetConfig.maxCapacityKg) {
          delete copy.approxWeightKg;
        }
        return copy;
      });
      updateDraft({ vehicleCategory: cat });
    }
  };

  // Icono dinámico según modalidad
  const renderVehicleIcon = (cat: VehicleCategory, isSelected: boolean) => {
    const iconClass = `w-6 h-6 ${isSelected ? "text-amber-400" : "text-zinc-500"}`;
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

  // Validaciones según criterios de aceptación de HU-03 y reglas de peso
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

    // 3. Cantidad de bultos (opcional, pero no negativa si se ingresa)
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

    // Guardar temporalmente en QuoteContext
    updateDraft({
      vehicleCategory,
      description: description.trim(),
      needHelpers,
      helpersCount: needHelpers ? 1 : 0,
      packageCount: cleanPackages,
      approxWeightKg: cleanWeight,
      isCargoConfigured: true,
      currentStep: 2, // Avanzar hacia Paso 2 (Ruta y Direcciones)
    });

    setStep(2);
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-9 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      {/* Encabezado del Paso 1 */}
      <div className="border-b border-zinc-100 pb-6 mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-3">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Paso 1 de 3 · Configuración de carga
          </span>
          <h2 className="text-[24px] sm:text-[28px] font-bold text-[#171717] tracking-[-0.02em]">
            ¿Qué deseas transportar?
          </h2>
          <p className="text-[14px] text-zinc-500 mt-1">
            Elige la modalidad de vehículo adecuada, describe tus bienes y confirma si requieres ayudante.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8" noValidate>
        {/* A. SELECCIÓN DE MODALIDAD DEL VEHÍCULO */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider">
              1. Modalidad de vehículo *
            </label>
            <span className="text-[11px] font-semibold text-zinc-400">
              3 modalidades disponibles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {MVP_VEHICLE_CATEGORIES.map((cat) => {
              const config = VEHICLE_CONFIGS[cat];
              const isSelected = vehicleCategory === cat;

              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => handleSelectCategory(cat)}
                  className={`p-5 rounded-3xl text-left flex flex-col justify-between transition-all duration-300 relative cursor-pointer ${
                    isSelected
                      ? "bg-[#171717] text-white shadow-[0_14px_34px_rgb(0,0,0,0.16)] ring-2 ring-amber-400/50 -translate-y-0.5"
                      : "bg-zinc-50/80 hover:bg-white border border-zinc-200/80 hover:border-amber-300 text-[#171717] hover:shadow-[0_10px_26px_rgb(0,0,0,0.05)]"
                  }`}
                >
                  {/* Fila superior: Icono e indicador de selección */}
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                        isSelected
                          ? "bg-white/10 border border-white/10"
                          : "bg-white border border-zinc-200/80 shadow-xs"
                      }`}
                    >
                      {renderVehicleIcon(cat, isSelected)}
                    </div>

                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                        isSelected
                          ? "border-amber-400 bg-amber-400"
                          : "border-zinc-300"
                      }`}
                    >
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-[#171717]" />
                      )}
                    </span>
                  </div>

                  {/* Cuerpo: Nombre y descripción */}
                  <div>
                    <h3
                      className={`text-[16px] font-bold ${
                        isSelected ? "text-white" : "text-[#171717]"
                      }`}
                    >
                      {config.name}
                    </h3>
                    <p
                      className={`text-[12px] mt-1 leading-relaxed ${
                        isSelected ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      {config.description}
                    </p>
                  </div>

                  {/* Fila inferior: Capacidad y tarifa base documentada */}
                  <div
                    className={`pt-4 mt-4 border-t flex items-center justify-between text-xs ${
                      isSelected ? "border-white/10" : "border-zinc-200/70"
                    }`}
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        isSelected ? "text-zinc-300" : "text-zinc-600"
                      }`}
                    >
                      <Scale className="w-3.5 h-3.5 text-amber-500" />
                      Hasta {config.maxCapacityKg} kg
                    </span>
                    <span
                      className={`font-bold px-2.5 py-1 rounded-full ${
                        isSelected
                          ? "bg-amber-400/20 text-amber-300"
                          : "bg-amber-50 text-amber-700"
                      }`}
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
        </div>

        {/* B. DESCRIPCIÓN DE LA CARGA */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="cargo-description"
              className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider"
            >
              2. Describe los bienes a transportar *
            </label>
            <span className="text-[11px] font-medium text-zinc-400">
              {description.trim().length} caracteres
            </span>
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
            placeholder="Ej. 1 refrigeradora, 1 cama de 2 plazas, 4 cajas con vajilla y ropa, y 1 mesa de centro..."
            className={`w-full p-4 rounded-2xl border text-[14px] text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all resize-none placeholder:text-zinc-400 ${
              errors.description
                ? "border-red-400 bg-red-50/30 focus:border-red-500"
                : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
            }`}
          />

          {errors.description ? (
            <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errors.description}
            </p>
          ) : (
            <p className="text-xs text-zinc-400 mt-1.5">
              Sé específico para que los conductores independientes conozcan el espacio requerido.
            </p>
          )}
        </div>

        {/* C. DATOS COMPLEMENTARIOS (OPCIONALES: BULTOS Y PESO ESTIMADO) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Cantidad de Bultos */}
          <div>
            <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-2">
              Cantidad aprox. de bultos (opcional)
            </label>
            <div className="relative">
              <Package className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={0}
                step={1}
                value={packageCount}
                onChange={(e) => {
                  setPackageCount(e.target.value);
                  if (errors.packageCount) {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.packageCount;
                      return copy;
                    });
                  }
                }}
                placeholder="Ej. 6"
                className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-[14px] text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all ${
                  errors.packageCount
                    ? "border-red-400 bg-red-50/30 focus:border-red-500"
                    : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                }`}
              />
            </div>
            {errors.packageCount ? (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.packageCount}
              </p>
            ) : (
              <p className="text-[11px] text-zinc-400 mt-1.5">
                Total de cajas, paquetes o muebles sueltos.
              </p>
            )}
          </div>

          {/* Peso Aproximado en Kg */}
          <div>
            <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-2">
              Peso aprox. en kg (opcional)
            </label>
            <div className="relative">
              <Scale className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={0}
                value={approxWeightKg}
                onChange={(e) => {
                  const val = e.target.value;
                  setApproxWeightKg(val);
                  const weightNum = val.trim() !== "" ? Number(val) : null;
                  if (weightNum !== null && !isNaN(weightNum)) {
                    if (weightNum < 0) {
                      setErrors((prev) => ({
                        ...prev,
                        approxWeightKg: "El peso estimado no puede ser un número negativo.",
                      }));
                    } else if (weightNum > selectedConfig.maxCapacityKg) {
                      setErrors((prev) => ({
                        ...prev,
                        approxWeightKg: `El peso ingresado (${weightNum} kg) supera la capacidad máxima de ${selectedConfig.name} (${selectedConfig.maxCapacityKg} kg). Selecciona un vehículo de mayor capacidad o ajusta el peso.`,
                      }));
                    } else {
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.approxWeightKg;
                        return copy;
                      });
                    }
                  } else {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.approxWeightKg;
                      return copy;
                    });
                  }
                }}
                placeholder={`Ej. 120 (Máx. ${selectedConfig.maxCapacityKg} kg)`}
                className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-[14px] text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all ${
                  errors.approxWeightKg
                    ? "border-red-400 bg-red-50/30 focus:border-red-500"
                    : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                }`}
              />
            </div>
            {errors.approxWeightKg ? (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.approxWeightKg}
              </p>
            ) : (
              <p className="text-[11px] text-zinc-400 mt-1.5">
                Límite referencial para {selectedConfig.name}: {selectedConfig.maxCapacityKg} kg.
              </p>
            )}
          </div>
        </div>

        {/* ALERTA DE INCOMPATIBILIDAD DE CAPACIDAD */}
        {isOverweight && (
          <div className="p-5 rounded-3xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <p className="font-bold text-red-800">Incompatibilidad de Carga Detectada</p>
              <p className="mt-0.5 text-red-700">
                El peso aproximado ingresado ({parsedWeight} kg) supera la capacidad máxima de {selectedConfig.name} ({selectedConfig.maxCapacityKg} kg). Selecciona una modalidad con mayor capacidad (como Camioneta) o ajusta el peso estimado.
              </p>
            </div>
          </div>
        )}

        {/* D. NECESIDAD DE AYUDANTES DE CARGA */}
        <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-50/80 via-white to-zinc-50 border border-amber-200/70">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
            <div>
              <label className="block text-[12px] font-bold text-[#171717] uppercase tracking-wider">
                3. ¿Requieres ayudantes para carga y descarga? *
              </label>
              <p className="text-xs text-zinc-500 mt-1">
                Indica si necesitas apoyo manual para subir o bajar objetos pesados.
              </p>
            </div>

            {/* Opciones Sí / No tipo Pills */}
            <div className="inline-flex rounded-full bg-white p-1.5 border border-zinc-200 shadow-xs shrink-0">
              <button
                type="button"
                onClick={() => setNeedHelpers(false)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  !needHelpers
                    ? "bg-[#171717] text-white shadow-sm"
                    : "text-zinc-600 hover:text-[#171717]"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>No necesito</span>
              </button>

              <button
                type="button"
                onClick={() => setNeedHelpers(true)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  needHelpers
                    ? "bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-sm"
                    : "text-zinc-600 hover:text-[#171717]"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Sí, necesito</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[12px] text-zinc-600 pt-3 border-t border-amber-200/50">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {needHelpers
                ? "Se indicará a los transportistas que la solicitud requiere personal de apoyo para la carga."
                : "Tú o tu personal se encargarán directamente de subir y bajar los bienes."}
            </span>
          </div>
        </div>

        {/* E. BOTÓN DE ACCIÓN Y CONTINUIDAD */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 border-t border-zinc-100">
          <div className="text-xs text-zinc-500 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Tu borrador se guarda automáticamente mientras avanzas.</span>
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#171717] hover:bg-zinc-800 text-white font-semibold text-[14px] flex items-center justify-center gap-2 shadow-lg shadow-black/10 transition-all active:scale-[0.99] cursor-pointer"
          >
            <span>Guardar y Continuar a Ruta</span>
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </button>
        </div>
      </form>
    </div>
  );
}
