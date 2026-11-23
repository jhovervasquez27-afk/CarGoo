"use client";

// HU-04: Componente base para Mapa y Direcciones (Mapbox)
export default function MapboxPlaceholder() {
  return (
    <div className="rounded-xl border border-zinc-200 p-6 bg-white shadow-sm w-full">
      <h2 className="text-xl font-bold text-zinc-900 mb-2">2. Direcciones y Ruta</h2>
      <p className="text-sm text-zinc-500 mb-4">
        Selecciona origen y destino en el mapa de Huamanga para calcular la distancia.
      </p>

      <div className="bg-zinc-100 border border-dashed border-zinc-300 rounded-lg h-64 flex flex-col items-center justify-center text-xs text-zinc-500 gap-2">
        <p className="font-semibold text-zinc-700">Visor de Mapa Mapbox (Huamanga)</p>
        <p>[HU-04: Renderizado de mapa, pines origen/destino y cálculo de distancia - Pendiente]</p>
      </div>
    </div>
  );
}
