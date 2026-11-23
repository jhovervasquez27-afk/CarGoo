// HU-05: Tipos para Cotización Automática
export interface QuoteBreakdown {
  basePrice: number;
  distancePrice: number;
  helpersPrice: number;
  totalPrice: number;
  depositPercentage: number; // 15%
  depositAmount: number; // S/ 15%
  cashPercentage: number; // 85%
  cashAmount: number; // S/ 85%
}

export interface QuoteRequest {
  vehicleCategory: string;
  distanceKm: number;
  helpersCount: number;
  scheduledDate: string;
  scheduledTime: string;
}
