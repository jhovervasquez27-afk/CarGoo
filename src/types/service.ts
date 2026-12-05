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

export interface ServiceLifecycleFields {
  iniciado_at?: string | null;
  completado_at?: string | null;
  cancelado_at?: string | null;
  cancelado_por?: string | null;
  motivo_cancelacion?: string | null;
  comision_plataforma?: number;
  pago_transportista?: number;
  compensacion?: number;
}
