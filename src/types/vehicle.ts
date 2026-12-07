// Tipos para perfil del transportista y vehículo

export type VehicleCategory = "moto" | "auto" | "camioneta" | "camion_pequeno" | "camion_grande";

// Modalidades oficiales contempladas para el servicio
export const MVP_VEHICLE_CATEGORIES: VehicleCategory[] = ["moto", "auto", "camioneta"];

export interface CarrierProfile {
  id: string; // ID foráneo que corresponde a auth.users(id) y usuarios(id)
  licencia: string;
  isHabilitado: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface VehiclePhoto {
  id: string;
  vehiculoId: string;
  transportistaId: string;
  storagePath: string;
  url: string;
  fileName?: string | null;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileSize: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id?: string;
  transportistaId: string;
  categoria: VehicleCategory;
  placa: string; // Placa obligatoria y única
  marca: string;
  modelo: string;
  capacidadKg: number;
  operativo?: boolean;
  fotos?: VehiclePhoto[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CarrierRegistrationData {
  licencia: string;
  categoria: VehicleCategory;
  placa: string;
  marca: string;
  modelo: string;
  capacidadKg: number;
}
