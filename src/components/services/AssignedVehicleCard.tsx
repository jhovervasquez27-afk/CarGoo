"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { AssignedVehicleInfo } from "@/types/service";
import {
  AVATAR_BUCKET,
  VEHICLE_PHOTOS_BUCKET,
  getStoragePublicUrl,
} from "@/lib/photos/validation";
import {
  Image as ImageIcon,
  ShieldCheck,
  Truck,
  User,
  X,
} from "lucide-react";

interface AssignedVehicleCardProps {
  solicitudId: string;
  className?: string;
}

export default function AssignedVehicleCard({
  solicitudId,
  className = "",
}: AssignedVehicleCardProps) {
  const [info, setInfo] = useState<AssignedVehicleInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data, error } = await supabase.rpc("obtener_vehiculo_asignado", {
        p_solicitud_id: solicitudId,
      });
      if (!active) return;
      if (!error && data) {
        setInfo(data as AssignedVehicleInfo);
      } else {
        setInfo(null);
      }
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [solicitudId]);

  useEffect(() => {
    if (!preview) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [preview]);

  if (loading || !info) return null;

  const avatarUrl = getStoragePublicUrl(AVATAR_BUCKET, info.avatar_path);
  const photoUrls = (info.foto_paths || [])
    .map((path) => getStoragePublicUrl(VEHICLE_PHOTOS_BUCKET, path))
    .filter((url): url is string => Boolean(url));

  return (
    <>
      <div
        className={`rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3 ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-[12px] font-bold text-emerald-900">
            <Truck className="w-4 h-4 text-emerald-700" />
            Vehículo asignado
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3 h-3" />
            Confirmado
          </span>
        </div>

        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={info.transportista_nombre || "Transportista"}
              className="w-11 h-11 rounded-full object-cover ring-2 ring-emerald-300 shrink-0"
            />
          ) : (
            <span className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-emerald-950 truncate">
              {info.transportista_nombre || "Transportista CarGoo"}
            </p>
            <p className="text-[12px] text-emerald-800 truncate">
              {info.marca} {info.modelo} · Placa{" "}
              <strong>{info.placa}</strong> · {info.capacidad_kg} kg
            </p>
          </div>
        </div>

        {photoUrls.length > 0 ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {photoUrls.map((url, index) => (
              <button
                key={url}
                type="button"
                onClick={() => setPreview(url)}
                className="aspect-video rounded-lg overflow-hidden border border-emerald-200 bg-white hover:ring-2 hover:ring-emerald-400 transition cursor-pointer"
                title={`Ver foto ${index + 1} del vehículo`}
              >
                <img
                  src={url}
                  alt={`Vehículo asignado — foto ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-emerald-800/80 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" />
            El transportista aún no publicó fotos de esta unidad.
          </p>
        )}

        <p className="text-[11px] text-emerald-800/80">
          Verifica que la placa y el vehículo coincidan antes de iniciar el
          traslado.
        </p>
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreview(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreview(null)}
              aria-label="Cerrar visor"
              className="absolute -top-12 right-0 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={preview}
              alt="Vehículo asignado"
              className="max-h-[80vh] w-auto object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
}
