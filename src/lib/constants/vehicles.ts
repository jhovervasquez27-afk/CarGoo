import { VehicleCategory } from "@/types/vehicle";

export interface VehicleConfig {
  id: VehicleCategory;
  name: string;
  description: string;
  baseFare: number; // Tarifa base en soles (S/)
  costPerKm: number; // Costo por kilómetro en soles (S/)
  maxCapacityKg: number;
}

// Configuración de modalidades de vehículos en Huamanga según wireframe y backlog
export const VEHICLE_CONFIGS: Record<VehicleCategory, VehicleConfig> = {
  moto: {
    id: "moto",
    name: "Moto o panel pequeño",
    description: "Ideal para paquetes pequeños, cajas y mandados urgentes",
    baseFare: 15, // Tarifa base documentada en wireframe
    costPerKm: 2.0,
    maxCapacityKg: 100,
  },
  auto: {
    id: "auto",
    name: "Auto o van",
    description: "Maletas, paquetes medianos y electrodomésticos pequeños",
    baseFare: 25, // Tarifa base documentada en wireframe
    costPerKm: 2.5,
    maxCapacityKg: 250,
  },
  camioneta: {
    id: "camioneta",
    name: "Camioneta o unidad grande",
    description: "Muebles, mudanzas completas o cargas voluminosas",
    baseFare: 100, // Tarifa base documentada en wireframe
    costPerKm: 4.0,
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

export const COST_PER_HELPER = 20; // S/ por ayudante de carga
