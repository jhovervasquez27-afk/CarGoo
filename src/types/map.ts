// HU-04: Tipos para Direcciones y Distancia (Mapbox)
export interface GeoPoint {
  latitude: number;
  longitude: number;
  address: string;
}

export interface RouteInfo {
  origin: GeoPoint;
  destination: GeoPoint;
  distanceKm: number;
  durationMinutes: number;
  scheduledDate: string; // ISO date string
  scheduledTime: string; // HH:mm format
  isWithinCoverage: boolean;
}
