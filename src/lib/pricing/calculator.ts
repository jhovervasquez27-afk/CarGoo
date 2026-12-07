// Algoritmo de cotización automática
// Tarifa = Tarifa Base del Vehículo + (Kilómetros * Costo por Km)
// La tarifa base cubre los trayectos cortos. El ayudante es opcional y no tiene costo.
// Desglose: 15% depósito inicial en plataforma + 85% pago físico al transportista

import { QuoteBreakdown } from "@/types/quote";
import { VehicleCategory } from "@/types/vehicle";
import { VEHICLE_CONFIGS, COST_PER_HELPER } from "@/lib/constants/vehicles";

export interface CalculationInput {
  vehicleCategory: VehicleCategory;
  distanceKm: number;
  helpersCount: number;
  approxWeightKg?: number | null;
}

export interface WeightValidationResult {
  isValid: boolean;
  errorMessage?: string;
  maxCapacityKg: number;
  currentWeightKg?: number | null;
}

/**
 * Valida la compatibilidad entre el peso estimado informado y la capacidad de la modalidad vehicular.
 * Si el peso no fue informado (null, undefined o NaN), se respeta su carácter opcional y se considera válido.
 */
export function validateCargoWeight(
  vehicleCategory: VehicleCategory,
  approxWeightKg?: number | null
): WeightValidationResult {
  const vehicle = VEHICLE_CONFIGS[vehicleCategory] || VEHICLE_CONFIGS.camioneta;

  if (approxWeightKg !== null && approxWeightKg !== undefined && !isNaN(approxWeightKg)) {
    if (approxWeightKg > vehicle.maxCapacityKg) {
      return {
        isValid: false,
        errorMessage: `El peso aproximado (${approxWeightKg} kg) supera la capacidad máxima de ${vehicle.name} (${vehicle.maxCapacityKg} kg). Selecciona un vehículo de mayor capacidad (como Camioneta) o ajusta el peso de tus bienes.`,
        maxCapacityKg: vehicle.maxCapacityKg,
        currentWeightKg: approxWeightKg,
      };
    }
    return {
      isValid: true,
      maxCapacityKg: vehicle.maxCapacityKg,
      currentWeightKg: approxWeightKg,
    };
  }

  // Peso opcional no informado: válido sin inventar valores
  return {
    isValid: true,
    maxCapacityKg: vehicle.maxCapacityKg,
    currentWeightKg: null,
  };
}

export function calculateQuote({
  vehicleCategory,
  distanceKm,
  helpersCount,
  approxWeightKg,
}: CalculationInput): QuoteBreakdown {
  const vehicle = VEHICLE_CONFIGS[vehicleCategory] || VEHICLE_CONFIGS.camioneta;

  // Validación estricta de compatibilidad de peso si fue informado
  const weightCheck = validateCargoWeight(vehicleCategory, approxWeightKg);
  if (!weightCheck.isValid) {
    throw new Error(weightCheck.errorMessage);
  }

  const basePrice = vehicle.baseFare;
  const distancePrice = Math.round(distanceKm * vehicle.costPerKm * 100) / 100;
  const helpersPrice = helpersCount * COST_PER_HELPER;

  const totalRaw = basePrice + distancePrice + helpersPrice;
  const totalPrice = Math.round(totalRaw * 100) / 100;

  // Desglose 15% depósito y 85% pago en efectivo garantizando suma exacta al céntimo
  const depositAmount = Math.round(totalPrice * 0.15 * 100) / 100;
  const cashAmount = Math.round((totalPrice - depositAmount) * 100) / 100;

  return {
    basePrice,
    distancePrice,
    helpersPrice,
    totalPrice,
    depositPercentage: 15,
    depositAmount,
    cashPercentage: 85,
    cashAmount,
  };
}
