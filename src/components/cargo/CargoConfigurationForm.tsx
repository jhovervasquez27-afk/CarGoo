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
  FileText,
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
  const [isSubmittedSuccess, setIsSubmittedSuccess] = useState(false);

  // Sincronizar si draft cambia externamente
  useEffect(() => {
    if (draft.vehicleCategory) setVehicleCategory(draft.vehicleCategory);
    if (draft.description) setDescription(draft.description);
    if (draft.needHelpers !== undefined) setNeedHelpers(draft.needHelpers);
    if (draft.packageCount !== null && draft.packageCount !== undefined) {
      setPackageCount(String(draft.packageCount));
    }
    if (draft.approxWeightKg !== null && draft.approxWeightKg !== undefined) {
      setApproxWeightKg(String(draft.approxWeightKg));
    }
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
    const iconClass = `w-6 h-6 ${isSelected ? "text-blue-600" : "text-slate-500"}`;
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

    setIsSubmittedSuccess(true);
    setStep(2);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
      {/* Encabezado del Paso 1 */}
      <div className="border-b border-slate-100 pb-5 mb-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
          <span className="w-2 h-2 rounded-full bg-blue-600" />
          <span>Paso 1 de 3 • Release 1 (HU-03)</span>
        </div>
        <h2 className="text-2xl font-black text-[#0F2449]">
          Configuración de Carga y Vehículo
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Selecciona el tipo de transporte adecuado para tus bienes, descríbelos e indícanos si requerirás personal de carga.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-7" noValidate>
        {/* A. SELECCIÓN DE MODALIDAD DEL VEHÍCULO */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              1. Selecciona la Modalidad de Vehículo *
            </label>
            <span className="text-[11px] font-semibold text-slate-400">
              3 modalidades aprobadas MVP
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {MVP_VEHICLE_CATEGORIES.map((cat) => {
              const config = VEHICLE_CONFIGS[cat];
              const isSelected = vehicleCategory === cat;

              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => handleSelectCategory(cat)}
                  className={`p-4 rounded-xl border-2 text-left flex flex-col justify-between transition-all relative ${
                    isSelected
                      ? "border-blue-600 bg-blue-50/50 shadow-sm ring-2 ring-blue-500/10"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  {/* Fila superior: Icono e indicador de selección */}
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                        isSelected ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {renderVehicleIcon(cat, isSelected)}
                    </div>

                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                        isSelected ? "border-blue-600 bg-blue-600" : "border-slate-300"
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                  </div>

                  {/* Cuerpo: Nombre y descripción */}
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0F2449]">
                      {config.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {config.description}
                    </p>
                  </div>

                  {/* Fila inferior: Capacidad y tarifa base documentada */}
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                      <Scale className="w-3.5 h-3.5 text-slate-400" />
                      Hasta {config.maxCapacityKg} kg
                    </span>
                    <span className="font-extrabold text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-md">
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
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="cargo-description"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
            >
              2. Describe los bienes a transportar *
            </label>
            <span className="text-[11px] text-slate-400">
              {description.trim().length} caracteres
            </span>
          </div>

          <div className="relative">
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
              className={`w-full p-3.5 rounded-xl border text-sm text-slate-900 focus:outline-none transition-colors resize-none placeholder:text-slate-400 ${
                errors.description
                  ? "border-red-400 bg-red-50/20 focus:border-red-500"
                  : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
              }`}
            />
          </div>

          {errors.description ? (
            <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errors.description}
            </p>
          ) : (
            <p className="text-xs text-slate-400 mt-1">
              Sé lo más específico posible para que los transportistas conozcan el volumen necesario.
            </p>
          )}
        </div>

        {/* C. DATOS COMPLEMENTARIOS (OPCIONALES: BULTOS Y PESO ESTIMADO) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Cantidad de Bultos */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Cantidad aprox. de bultos (opcional)
            </label>
            <div className="relative">
              <Package className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                className={`w-full pl-11 pr-4 py-3 rounded-xl border text-sm text-slate-900 focus:outline-none transition-colors ${
                  errors.packageCount
                    ? "border-red-400 bg-red-50/20 focus:border-red-500"
                    : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
                }`}
              />
            </div>
            {errors.packageCount ? (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.packageCount}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">
                Total de cajas, paquetes o muebles sueltos.
              </p>
            )}
          </div>

          {/* Peso Aproximado en Kg */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Peso aprox. en kg (opcional)
            </label>
            <div className="relative">
              <Scale className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                className={`w-full pl-11 pr-4 py-3 rounded-xl border text-sm text-slate-900 focus:outline-none transition-colors ${
                  errors.approxWeightKg
                    ? "border-red-400 bg-red-50/20 focus:border-red-500"
                    : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
                }`}
              />
            </div>
            {errors.approxWeightKg ? (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.approxWeightKg}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">
                Límite referencial para {selectedConfig.name}: {selectedConfig.maxCapacityKg} kg.
              </p>
            )}
          </div>
        </div>

        {/* ALERTA DE INCOMPATIBILIDAD DE CAPACIDAD */}
        {isOverweight && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <p className="font-bold text-red-800">Incompatibilidad de Carga Detectada</p>
              <p className="mt-0.5 text-red-700">
                El peso aproximado ingresado ({parsedWeight} kg) supera la capacidad máxima de {selectedConfig.name} ({selectedConfig.maxCapacityKg} kg). Para continuar a la cotización, debes seleccionar una modalidad con mayor capacidad (como Camioneta) o ajustar el peso estimado.
              </p>
            </div>
          </div>
        )}

        {/* D. NECESIDAD DE AYUDANTES DE CARGA */}
        <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                3. ¿Requieres ayudantes para carga y descarga? *
              </label>
              <p className="text-xs text-slate-500 mt-0.5">
                Indica si necesitas apoyo manual para subir o bajar objetos pesados.
              </p>
            </div>

            {/* Opciones Sí / No tipo Pills */}
            <div className="inline-flex rounded-xl bg-white p-1 border border-slate-300 shadow-sm shrink-0">
              <button
                type="button"
                onClick={() => setNeedHelpers(false)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  !needHelpers
                    ? "bg-[#0F2449] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>No necesito</span>
              </button>

              <button
                type="button"
                onClick={() => setNeedHelpers(true)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  needHelpers
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Sí, necesito</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-200/60">
            <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>
              {needHelpers
                ? "Se indicará a los transportistas que la solicitud requiere personal de apoyo para la carga."
                : "Tú o tu personal se encargarán directamente de subir y bajar los bienes."}
            </span>
          </div>
        </div>

        {/* E. BOTÓN DE ACCIÓN Y CONTINUIDAD */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Los datos se guardan temporalmente en tu cotización local.</span>
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#0F2449] hover:bg-[#1E3A8A] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-[0.99]"
          >
            <span>Guardar y Continuar a Ruta</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
