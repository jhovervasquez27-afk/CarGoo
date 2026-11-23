// Constantes geográficas para Huamanga, Ayacucho, Perú

// Coordenadas centrales de Huamanga (Plaza Mayor / Plaza de Armas)
export const HUAMANGA_CENTER = {
  latitude: -13.1639,
  longitude: -74.2236,
  zoom: 14,
};

// Bounding box del área urbana y distritos principales de Huamanga (Regla configurable para el MVP)
// Cubre: Ayacucho Centro, San Juan Bautista, Carmen Alto, Jesús Nazareno, Aeropuerto y Terminal
export const HUAMANGA_BOUNDS = {
  minLon: -74.2600,
  maxLon: -74.1800,
  minLat: -13.2000,
  maxLat: -13.1300,
};

// Puntos de referencia y atajos urbanos en Huamanga para el MVP
export const HUAMANGA_LANDMARKS = [
  {
    name: "Plaza Mayor de Huamanga",
    district: "Ayacucho",
    latitude: -13.1639,
    longitude: -74.2236,
    address: "Portal Municipal, Plaza Mayor, Huamanga",
  },
  {
    name: "Mercado Central / Magdalena",
    district: "Ayacucho",
    latitude: -13.1678,
    longitude: -74.2205,
    address: "Jr. Carlos F. Vivanco, Huamanga",
  },
  {
    name: "Plaza de San Juan Bautista",
    district: "San Juan Bautista",
    latitude: -13.1748,
    longitude: -74.2272,
    address: "Plaza San Juan Bautista, Huamanga",
  },
  {
    name: "Mirador / Plaza Carmen Alto",
    district: "Carmen Alto",
    latitude: -13.1812,
    longitude: -74.2215,
    address: "Plaza Principal de Carmen Alto, Huamanga",
  },
  {
    name: "Terminal Terrestre Los Libertadores",
    district: "San Juan Bautista",
    latitude: -13.1705,
    longitude: -74.2162,
    address: "Av. Las Américas, Terminal Los Libertadores",
  },
  {
    name: "Aeropuerto Coronel FAP Alfredo Mendívil",
    district: "Jesús Nazareno",
    latitude: -13.1539,
    longitude: -74.2045,
    address: "Av. Aviación s/n, Aeropuerto de Ayacucho",
  },
];

/**
 * Valida si un punto geográfico se encuentra dentro del área de cobertura de Huamanga.
 */
export function isWithinHuamangaCoverage(lat: number, lon: number): boolean {
  return (
    lat >= HUAMANGA_BOUNDS.minLat &&
    lat <= HUAMANGA_BOUNDS.maxLat &&
    lon >= HUAMANGA_BOUNDS.minLon &&
    lon <= HUAMANGA_BOUNDS.maxLon
  );
}

/**
 * Obtiene la fecha y hora actual en la zona horaria de Huamanga (Perú: America/Lima, UTC-5).
 */
export function getPeruCurrentDateTime() {
  const now = new Date();
  const peruString = now.toLocaleString("en-US", { timeZone: "America/Lima" });
  const peruDate = new Date(peruString);

  const year = peruDate.getFullYear();
  const month = String(peruDate.getMonth() + 1).padStart(2, "0");
  const day = String(peruDate.getDate()).padStart(2, "0");
  const hours = String(peruDate.getHours()).padStart(2, "0");
  const minutes = String(peruDate.getMinutes()).padStart(2, "0");

  const todayDateStr = `${year}-${month}-${day}`;
  const currentTimeStr = `${hours}:${minutes}`;

  return { todayDateStr, currentTimeStr, peruDate };
}
