import { VehicleCategory } from "@/types/vehicle";

export interface VehicleConfig {
  id: VehicleCategory;
  name: string;
  description: string;
  baseFare: number; // Tarifa base en soles (S/)
  costPerKm: number; // Costo por kilómetro en soles (S/)
  maxCapacityKg: number;
}

// Configuración de modalidades de vehículos en Huamanga
export const VEHICLE_CONFIGS: Record<VehicleCategory, VehicleConfig> = {
  moto: {
    id: "moto",
    name: "Moto carga",
    description: "Ideal para paquetes pequeños, cajas",
    baseFare: 5, // Tarifa base para trayectos cortos
    costPerKm: 3.0,
    maxCapacityKg: 100,
  },
  auto: {
    id: "auto",
    name: "Auto o van",
    description: "Maletas, paquetes medianos y electrodomésticos pequeños",
    baseFare: 10, // Tarifa base para trayectos cortos
    costPerKm: 4.0,
    maxCapacityKg: 250,
  },
  camioneta: {
    id: "camioneta",
    name: "Unidad grande",
    description: "Muebles, mudanzas completas o cargas voluminosas",
    baseFare: 50, // Tarifa base para trayectos cortos
    costPerKm: 5.0,
    maxCapacityKg: 1500,
  },
  camion_pequeno: {
    id: "camion_pequeno",
    name: "Camión Pequeño",
    description: "Carga mediana comercial o fletes interdistritales",
    baseFare: 120,
    costPerKm: 4.5,
    maxCapacityKg: 2500,
  },
  camion_grande: {
    id: "camion_grande",
    name: "Camión Grande",
    description: "Mudanza completa de casa o cargas pesadas",
    baseFare: 180,
    costPerKm: 6.0,
    maxCapacityKg: 5000,
  },
};

export const COST_PER_HELPER = 0; // El ayudante es un apoyo opcional sin costo adicional
