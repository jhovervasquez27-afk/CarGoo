// HU-03: Tipos para Configuración de Carga
import { VehicleCategory } from "./vehicle";

export type LoadType = "muebles" | "electrodomesticos" | "cajas" | "materiales" | "mudanza_completa" | "otro";

export interface CargoConfig {
  vehicleCategory: VehicleCategory;
  loadType?: LoadType;
  description: string;
  needHelpers: boolean;
  packageCount?: number | null;
  approxWeightKg?: number | null;
  hasElevatorOrigin?: boolean;
  hasElevatorDestination?: boolean;
  floorOrigin?: number;
  floorDestination?: number;
}
