"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ShieldCheck,
  Star,
  User,
  X,
} from "lucide-react";
import type { AvailableCarrier } from "@/types/service";
import {
  AVATAR_BUCKET,
  VEHICLE_PHOTOS_BUCKET,
  getStoragePublicUrl,
} from "@/lib/photos/validation";

interface CarrierGalleryDialogProps {
  carrier: AvailableCarrier | null;
  onClose: () => void;
}

export default function CarrierGalleryDialog({
  carrier,
  onClose,
}: CarrierGalleryDialogProps) {
  const [index, setIndex] = useState(0);

  const photos = (carrier?.foto_paths || [])
    .map((path) => getStoragePublicUrl(VEHICLE_PHOTOS_BUCKET, path))
    .filter((url): url is string => Boolean(url));

  useEffect(() => {
    if (!carrier) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (photos.length <= 1) return;
      if (event.key === "ArrowRight") {
        setIndex((prev) => (prev + 1) % photos.length);
      }
      if (event.key === "ArrowLeft") {
        setIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [carrier, photos.length, onClose]);

  if (!carrier) return null;

  const safeIndex = Math.min(index, Math.max(photos.length - 1, 0));

  const avatarUrl = getStoragePublicUrl(AVATAR_BUCKET, carrier.avatar_path);
  const rating = Number(carrier.promedio_calificacion || 0);
  const totalRatings = Number(carrier.total_calificaciones || 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-zinc-100">
          <div className="flex items-center gap-3.5 min-w-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={carrier.full_name}
                className="w-14 h-14 rounded-full object-cover ring-2 ring-amber-400/50 shrink-0"
              />
            ) : (
              <span className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center shrink-0">
                <User className="w-6 h-6" />
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-[19px] font-bold text-[#171717] truncate">
                {carrier.full_name}
              </h3>
              <p className="text-[13px] text-zinc-500 truncate">
                {carrier.marca} {carrier.modelo} · Placa {carrier.placa}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {rating.toFixed(1)} / 5
                  <span className="font-medium text-amber-700/80">
                    ({totalRatings} {totalRatings === 1 ? "calificación" : "calificaciones"})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Hasta {carrier.capacidad_kg} kg
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar galería"
            className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {photos.length === 0 ? (
            <div className="border-2 border-dashed border-zinc-200 rounded-2xl p-10 text-center bg-zinc-50/70">
              <ImageIcon className="w-10 h-10 text-zinc-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-zinc-700">
                Este transportista aún no publicó fotos de su vehículo
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Puedes revisar su calificación y los datos de la unidad antes de elegirlo.
              </p>
            </div>
          ) : (
            <>
              <div className="relative rounded-2xl overflow-hidden bg-zinc-950 flex items-center justify-center min-h-[240px] sm:min-h-[360px]">
                <img
                  src={photos[safeIndex]}
                  alt={`Vehículo de ${carrier.full_name} — foto ${safeIndex + 1}`}
                  className="max-h-[60vh] w-auto object-contain"
                />
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setIndex((prev) => (prev - 1 + photos.length) % photos.length)
                      }
                      aria-label="Fotografía anterior"
                      className="absolute left-3 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white transition cursor-pointer"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIndex((prev) => (prev + 1) % photos.length)}
                      aria-label="Siguiente fotografía"
                      className="absolute right-3 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white transition cursor-pointer"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </>
                )}
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-bold">
                  Foto {safeIndex + 1} de {photos.length}
                </span>
              </div>

              {photos.length > 1 && (
                <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                  {photos.map((url, photoIndex) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setIndex(photoIndex)}
                      className={`aspect-video rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                        photoIndex === index
                          ? "border-amber-500"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Miniatura ${photoIndex + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
