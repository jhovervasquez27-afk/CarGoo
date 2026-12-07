// Ciclo de vida, liquidación y calificaciones del servicio
export type ServiceStatus =
  | "Pendiente"
  | "Asignado"
  | "EnCurso"
  | "Completado"
  | "Cancelado";

export interface ServiceRating {
  id?: string;
  solicitud_id: string;
  estrellas: number;
  comentario?: string | null;
  created_at?: string;
}

export interface ServiceFeedback {
  tipo: "ok" | "error";
  texto: string;
}

export interface CancelServiceResult {
  solicitud_id: string;
  estado: ServiceStatus;
  cancelado_por: "cliente" | "transportista";
  penalidad: number;
  reembolso_cliente: number;
  compensacion: number;
  plataforma: number;
  reintegro_garantia: number;
}

export interface FinalizeServiceResult {
  solicitud_id: string;
  estado: ServiceStatus;
  comision_plataforma: number;
  pago_transportista: number;
  garantia_reintegrada: number;
}

export interface RateServiceResult {
  calificacion_id: string;
  estrellas: number;
}

export interface ServiceRequestSummary {
  id: string;
  estado: ServiceStatus;
  precio_total: number;
  deposito_cliente: number;
  garantia_transportista: number;
}

export interface AvailableCarrier {
  transportista_id: string;
  full_name: string;
  avatar_path?: string | null;
  vehiculo_id: string;
  categoria: string;
  placa: string;
  marca: string;
  modelo: string;
  capacidad_kg: number;
  disponible_hasta: string | null;
  promedio_calificacion: number;
  total_calificaciones: number;
  foto_paths?: string[] | null;
}

export interface AssignedVehicleInfo {
  vehiculo_id: string;
  categoria: string;
  placa: string;
  marca: string;
  modelo: string;
  capacidad_kg: number;
  transportista_nombre: string | null;
  avatar_path: string | null;
  foto_paths: string[] | null;
}

export interface ServiceLifecycleFields {
  iniciado_at?: string | null;
  completado_at?: string | null;
  cancelado_at?: string | null;
  cancelado_por?: string | null;
  motivo_cancelacion?: string | null;
  comision_plataforma?: number;
  pago_transportista?: number;
  compensacion?: number;
  expira_at?: string | null;
  publicada_at?: string | null;
  transportistas_permitidos?: string[] | null;
  vehiculo_id?: string | null;
  foto_carga_path?: string | null;
  transportista_id?: string | null;
}
