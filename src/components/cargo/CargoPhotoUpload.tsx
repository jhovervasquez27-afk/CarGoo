"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  CARGO_PHOTOS_BUCKET,
  IMAGE_ACCEPT_ATTRIBUTE,
  getStoragePublicUrl,
  validatePhotoFileClient,
} from "@/lib/photos/validation";
import { uploadFormDataWithProgress } from "@/lib/photos/uploadClient";

interface CargoPhotoUploadProps {
  value: string | null;
  onChange: (path: string | null) => void;
  disabled?: boolean;
}

export default function CargoPhotoUpload({
  value,
  onChange,
  disabled = false,
}: CargoPhotoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = getStoragePublicUrl(CARGO_PHOTOS_BUCKET, value);

  const deleteRemote = async (path: string) => {
    try {
      await fetch(`/api/photos/cargo?path=${encodeURIComponent(path)}`, {
        method: "DELETE",
      });
    } catch {
      // El archivo huérfano no bloquea el flujo; el usuario ya actualizó su selección.
    }
  };

  const handleSelectFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;

    setError(null);

    const validation = validatePhotoFileClient(file);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setIsUploading(true);
    setProgress(5);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const result = await uploadFormDataWithProgress<{
        path: string;
        url: string | null;
        message?: string;
      }>("/api/photos/cargo", "POST", formData, setProgress);

      const previousPath = value;
      onChange(result.path);
      if (previousPath) {
        await deleteRemote(previousPath);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo subir la fotografía. Verifica tu conexión e intenta nuevamente."
      );
    } finally {
      setIsUploading(false);
      setProgress(0);
    }
  };

  const handleRemove = async () => {
    if (!value || isUploading) return;
    setError(null);
    const previousPath = value;
    onChange(null);
    await deleteRemote(previousPath);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3 p-3 rounded-2xl border border-zinc-200/80 bg-white">
        <input
          ref={inputRef}
          type="file"
          accept={IMAGE_ACCEPT_ATTRIBUTE}
          onChange={handleSelectFile}
          disabled={disabled || isUploading}
          className="hidden"
        />

        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Fotografía de la carga"
            className="w-12 h-12 rounded-xl object-cover border border-zinc-200 shrink-0"
          />
        ) : (
          <span className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Camera className="w-5 h-5" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-[#171717]">
            Foto de la carga{" "}
            <span className="font-medium text-zinc-400">*</span>
          </p>
          <p className="text-[11px] text-zinc-500 truncate">
            {isUploading
              ? `Subiendo ${progress}%...`
              : previewUrl
              ? "Se adjuntará a tu solicitud."
              : "Ayuda al transportista a aceptar con confianza."}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || isUploading}
            title={previewUrl ? "Reemplazar foto" : "Subir foto"}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-zinc-200 bg-white text-zinc-600 hover:border-amber-300 hover:text-amber-700 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : previewUrl ? (
              <RefreshCw className="w-4 h-4" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
          </button>

          {previewUrl && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={disabled || isUploading}
              aria-label="Eliminar foto"
              title="Eliminar foto"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-100 transition disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isUploading && (
        <div className="w-full h-1.5 rounded-full bg-amber-100 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && (
        <p className="text-[11px] text-red-700 flex items-start gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
