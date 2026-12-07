"use client";

import React, { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { HUAMANGA_CENTER } from "@/lib/constants/huamanga";
import { GeoPoint } from "@/types/map";

interface MapboxRouteMapProps {
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  routeCoordinates?: [number, number][];
  activeMode: "origin" | "destination";
  onMapClick: (lat: number, lng: number) => void;
  onOriginDrag?: (lat: number, lng: number) => void;
  onDestinationDrag?: (lat: number, lng: number) => void;
  className?: string;
}

export default function MapboxRouteMap({
  origin,
  destination,
  routeCoordinates,
  activeMode,
  onMapClick,
  onOriginDrag,
  onDestinationDrag,
  className = "",
}: MapboxRouteMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const originMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const destinationMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const onOriginDragRef = useRef(onOriginDrag);
  const onDestinationDragRef = useRef(onDestinationDrag);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    onOriginDragRef.current = onOriginDrag;
  }, [onOriginDrag]);

  useEffect(() => {
    onDestinationDragRef.current = onDestinationDrag;
  }, [onDestinationDrag]);

  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || "";
  const tokenError =
    !token || token.includes("placeholder")
      ? "Token público de Mapbox no configurado en .env.local."
      : null;

  // 1. Inicialización del mapa Mapbox
  useEffect(() => {
    if (!mapContainerRef.current || tokenError) return;

    try {
      mapboxgl.accessToken = token;

      const map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [HUAMANGA_CENTER.longitude, HUAMANGA_CENTER.latitude],
        zoom: HUAMANGA_CENTER.zoom,
        attributionControl: true,
      });

      map.addControl(new mapboxgl.NavigationControl({ showCompass: true }), "top-right");

      map.on("load", () => {
        setMapLoaded(true);
      });

      map.on("error", (e) => {
        console.error("Error en mapa Mapbox:", e);
        if (e.error?.message?.includes("Forbidden") || e.error?.message?.includes("Unauthorized")) {
          setMapError("Error de autenticación con el token de Mapbox.");
        }
      });

      map.on("click", (e) => {
        const { lng, lat } = e.lngLat;
        onMapClickRef.current(lat, lng);
      });

      mapRef.current = map;

      return () => {
        map.remove();
        mapRef.current = null;
      };
    } catch (err: unknown) {
      console.error("Excepción al inicializar Mapbox:", err);
      const message = err instanceof Error ? err.message : "Error al cargar Mapbox.";
      Promise.resolve().then(() => setMapError(message));
    }
  }, [token, tokenError]);

  // 2. Actualización del Marcador de Origen (A)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (origin) {
      if (!originMarkerRef.current) {
        // Crear elemento DOM personalizado para el marcador de Origen
        const wrapper = document.createElement("div");
        wrapper.className = "flex flex-col items-center";

        const el = document.createElement("div");
        el.className =
          "flex items-center justify-center w-12 h-12 rounded-full bg-[#171717] text-amber-400 font-black text-lg shadow-[0_10px_25px_rgba(0,0,0,0.35)] border-[3px] border-white ring-4 ring-amber-400/40 cursor-pointer";
        el.innerText = "A";

        const tag = document.createElement("span");
        tag.className =
          "mt-1 px-2.5 py-0.5 rounded-full bg-white text-[10px] font-bold uppercase tracking-wide text-[#171717] shadow-md border border-zinc-200";
        tag.innerText = "Origen";

        wrapper.appendChild(el);
        wrapper.appendChild(tag);

        originMarkerRef.current = new mapboxgl.Marker({ element: wrapper, draggable: true, anchor: "bottom" })
          .setLngLat([origin.longitude, origin.latitude])
          .setPopup(new mapboxgl.Popup({ offset: 30 }).setHTML("<b class='text-xs text-blue-900'>Punto de Origen (A)</b>"))
          .addTo(map);

        originMarkerRef.current.on("dragend", () => {
          const lngLat = originMarkerRef.current?.getLngLat();
          if (lngLat) {
            if (onOriginDragRef.current) {
              onOriginDragRef.current(lngLat.lat, lngLat.lng);
            } else {
              onMapClickRef.current(lngLat.lat, lngLat.lng);
            }
          }
        });
      } else {
        originMarkerRef.current.setLngLat([origin.longitude, origin.latitude]);
      }
    } else if (originMarkerRef.current) {
      originMarkerRef.current.remove();
      originMarkerRef.current = null;
    }
  }, [origin, mapLoaded]);

  // 3. Actualización del Marcador de Destino (B)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destination) {
      if (!destinationMarkerRef.current) {
        // Crear elemento DOM personalizado para el marcador de Destino
        const wrapper = document.createElement("div");
        wrapper.className = "flex flex-col items-center";

        const el = document.createElement("div");
        el.className =
          "flex items-center justify-center w-12 h-12 rounded-full bg-orange-600 text-white font-black text-lg shadow-[0_10px_25px_rgba(0,0,0,0.35)] border-[3px] border-white ring-4 ring-orange-400/40 cursor-pointer";
        el.innerText = "B";

        const tag = document.createElement("span");
        tag.className =
          "mt-1 px-2.5 py-0.5 rounded-full bg-white text-[10px] font-bold uppercase tracking-wide text-orange-700 shadow-md border border-zinc-200";
        tag.innerText = "Destino";

        wrapper.appendChild(el);
        wrapper.appendChild(tag);

        destinationMarkerRef.current = new mapboxgl.Marker({ element: wrapper, draggable: true, anchor: "bottom" })
          .setLngLat([destination.longitude, destination.latitude])
          .setPopup(new mapboxgl.Popup({ offset: 30 }).setHTML("<b class='text-xs text-orange-900'>Punto de Destino (B)</b>"))
          .addTo(map);

        destinationMarkerRef.current.on("dragend", () => {
          const lngLat = destinationMarkerRef.current?.getLngLat();
          if (lngLat) {
            if (onDestinationDragRef.current) {
              onDestinationDragRef.current(lngLat.lat, lngLat.lng);
            } else {
              onMapClickRef.current(lngLat.lat, lngLat.lng);
            }
          }
        });
      } else {
        destinationMarkerRef.current.setLngLat([destination.longitude, destination.latitude]);
      }
    } else if (destinationMarkerRef.current) {
      destinationMarkerRef.current.remove();
      destinationMarkerRef.current = null;
    }
  }, [destination, mapLoaded]);

  // 4. Dibujo de la Ruta Vial (GeoJSON LineString)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const sourceId = "cargoo-route-source";
    const layerId = "cargoo-route-layer";

    if (routeCoordinates && routeCoordinates.length > 0) {
      const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: routeCoordinates,
        },
      };

      const existingSource = map.getSource(sourceId) as mapboxgl.GeoJSONSource | undefined;

      if (existingSource) {
        existingSource.setData(geojson);
      } else {
        map.addSource(sourceId, {
          type: "geojson",
          data: geojson,
        });

        map.addLayer({
          id: layerId,
          type: "line",
          source: sourceId,
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": "#2563EB", // Brand Blue oficial de CarGoo
            "line-width": 5,
            "line-opacity": 0.85,
          },
        });
      }

      // Ajustar vista del mapa para encuadrar la ruta y ambos marcadores
      const bounds = new mapboxgl.LngLatBounds();
      routeCoordinates.forEach((coord) => bounds.extend(coord));
      map.fitBounds(bounds, {
        padding: { top: 60, bottom: 60, left: 60, right: 60 },
        maxZoom: 16,
        duration: 800,
      });
    } else {
      // Eliminar capa y fuente si la ruta se resetea
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    }
  }, [routeCoordinates, mapLoaded]);

  return (
    <div className={`relative w-full rounded-3xl overflow-hidden border border-zinc-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.06)] ${className}`}>
      {/* Contenedor del mapa */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[380px] sm:min-h-[480px]" />

      {/* Banner de error de mapa */}
      {(tokenError || mapError) && (
        <div className="absolute inset-0 bg-[#171717]/85 backdrop-blur-md flex items-center justify-center p-6 text-center text-white z-20">
          <div className="max-w-sm">
            <p className="text-sm font-bold text-amber-400 mb-1">Error de Inicialización Mapbox</p>
            <p className="text-xs text-zinc-300">{tokenError || mapError}</p>
          </div>
        </div>
      )}

      {/* Indicador flotante del modo de selección activo */}
      <div className="absolute top-3.5 left-3.5 z-10 bg-white/95 backdrop-blur-md px-4 py-2 rounded-full shadow-lg border border-zinc-200/80 text-xs flex items-center gap-2">
        <span
          className={`w-2.5 h-2.5 rounded-full animate-pulse ${
            activeMode === "origin" ? "bg-[#171717]" : "bg-orange-500"
          }`}
        />
        <span className="font-semibold text-zinc-700">
          Haz clic en el mapa para fijar:{" "}
          <span className={activeMode === "origin" ? "text-[#171717] font-extrabold" : "text-orange-600 font-extrabold"}>
            {activeMode === "origin" ? "ORIGEN (A)" : "DESTINO (B)"}
          </span>
        </span>
      </div>

      {/* Mini guía de atajo al pie del mapa */}
      <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:right-auto z-10 bg-[#171717]/90 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 text-[11px] text-zinc-300 shadow-lg flex items-center gap-3">
        <span className="flex items-center gap-1.5 font-bold text-amber-400">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> A: Origen
        </span>
        <span className="flex items-center gap-1.5 font-bold text-orange-400">
          <span className="w-2 h-2 rounded-full bg-orange-400" /> B: Destino
        </span>
        <span className="hidden sm:inline text-zinc-400">| Arrastra los pines para ajustar</span>
      </div>
    </div>
  );
}
