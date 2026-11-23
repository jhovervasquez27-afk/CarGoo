// HU-04: Helper para Mapbox Directions API y Geocoding
export interface DirectionsResult {
  distanceKm: number;
  durationMinutes: number;
  coordinates: [number, number][]; // LineString GeoJSON coordinates [longitud, latitud]
}

/**
 * Obtiene la ruta y distancia entre origen y destino mediante Mapbox Directions API.
 * Respeta el orden exigido por Mapbox: [longitud, latitud].
 * Perfil: mapbox/driving para las modalidades de transporte del MVP.
 */
export async function getDirectionsRoute(
  origin: { longitude: number; latitude: number },
  destination: { longitude: number; latitude: number },
  accessToken?: string
): Promise<DirectionsResult> {
  const token = accessToken || process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  if (!token || token.includes("placeholder")) {
    throw new Error("Token de Mapbox no configurado. Revisa tu archivo .env.local");
  }

  // Orden estricto Mapbox: longitud,latitud;longitud,latitud
  const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}?geometries=geojson&overview=full&access_token=${token}`;

  const response = await fetch(url);
  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(
      errorBody?.message || `Error en Mapbox Directions API (${response.status}): ${response.statusText}`
    );
  }

  const data = await response.json();
  if (!data.routes || data.routes.length === 0) {
    throw new Error("No se pudo calcular una ruta vial viable entre los puntos seleccionados en Huamanga");
  }

  const route = data.routes[0];
  // Conversión obligatoria de metros a kilómetros (redondeo a 1 decimal)
  const distanceKm = Math.round((route.distance / 1000) * 10) / 10;
  // Conversión de segundos a minutos
  const durationMinutes = Math.round(route.duration / 60);

  return {
    distanceKm,
    durationMinutes,
    coordinates: route.geometry.coordinates,
  };
}

/**
 * Realiza Geocodificación Inversa mediante Mapbox Geocoding API para obtener una dirección legible.
 */
export async function reverseGeocode(
  longitude: number,
  latitude: number,
  accessToken?: string
): Promise<string> {
  const token = accessToken || process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  if (!token || token.includes("placeholder")) {
    return `Ubicación en Huamanga (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
  }

  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${longitude},${latitude}.json?types=address,poi,neighborhood,locality&access_token=${token}`;
    const res = await fetch(url);
    if (!res.ok) return `Ubicación (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;

    const data = await res.json();
    if (data.features && data.features.length > 0) {
      return data.features[0].place_name || data.features[0].text;
    }
    return `Ubicación (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
  } catch {
    return `Ubicación (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
  }
}
