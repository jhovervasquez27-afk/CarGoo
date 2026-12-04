"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Plus,
  RefreshCw,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";
import type { VehiclePhoto } from "@/types/vehicle";
import {
  IMAGE_ACCEPT_ATTRIBUTE,
  MAX_VEHICLE_PHOTOS,
  formatFileSize,
  validatePhotoFileClient,
} from "@/lib/photos/validation";
import { uploadFormDataWithProgress } from "@/lib/photos/uploadClient";
import ConfirmDeleteModal from "@/components/photos/ConfirmDeleteModal";

interface PendingFileItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface VehiclePhotoGalleryProps {
  vehiculoId?: string;
  vehicleLabel: string;
  photos: VehiclePhoto[];
  onPhotosChange: (photos: VehiclePhoto[]) => void;
  // Modo registro inicial (antes de guardar el vehículo por primera vez)
  pendingInitialFiles?: File[];
  onPendingInitialFilesChange?: (files: File[]) => void;
}

export default function VehiclePhotoGallery({
  vehiculoId,
  vehicleLabel,
  photos,
  onPhotosChange,
  pendingInitialFiles = [],
  onPendingInitialFilesChange,
}: VehiclePhotoGalleryProps) {
  const addInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [pendingAdds, setPendingAdds] = useState<PendingFileItem[]>([]);
  const [replaceTarget, setReplaceTarget] = useState<{
    photo: VehiclePhoto;
    newFile: File;
    previewUrl: string;
  } | null>(null);
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VehiclePhoto | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatusText, setUploadStatusText] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Previews para modo registro inicial (derivados sin setState en useEffect)
  const initialPreviews = useMemo<PendingFileItem[]>(
    () =>
      pendingInitialFiles.map((file, idx) => ({
        id: `${file.name}-${file.size}-${idx}`,
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    [pendingInitialFiles]
  );

  useEffect(() => {
    return () => {
      initialPreviews.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [initialPreviews]);

  // Limpiar object URLs de pendingAdds al desmontar
  useEffect(() => {
    return () => {
      pendingAdds.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (replaceTarget?.previewUrl) {
        URL.revokeObjectURL(replaceTarget.previewUrl);
      }
    };
  }, [replaceTarget]);

  // Evitar cerrar accidentalmente si hay vistas previas sin guardar o una subida en curso
  useEffect(() => {
    const hasUnsaved =
      pendingAdds.length > 0 || replaceTarget !== null || isProcessing;
    if (!hasUnsaved) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [pendingAdds.length, replaceTarget, isProcessing]);

  // Navegación con teclado en el visor ampliado
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % photos.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length
        );
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIndex, photos.length]);

  const currentCount = vehiculoId ? photos.length : pendingInitialFiles.length;
  const remainingSlots = Math.max(0, MAX_VEHICLE_PHOTOS - currentCount);

  const handleSelectAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    if (addInputRef.current) {
      addInputRef.current.value = "";
    }

    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of fileList) {
      const check = validatePhotoFileClient(file);
      if (!check.valid) {
        errors.push(`${file.name}: ${check.error}`);
      } else {
        validFiles.push(file);
      }
    }

    if (errors.length > 0) {
      setErrorMessage(errors.join(" "));
    }

    if (validFiles.length === 0) return;

    // Modo registro inicial (aún no existe vehiculoId)
    if (!vehiculoId && onPendingInitialFilesChange) {
      const combined = [...pendingInitialFiles, ...validFiles].slice(0, MAX_VEHICLE_PHOTOS);
      if (pendingInitialFiles.length + validFiles.length > MAX_VEHICLE_PHOTOS) {
        setErrorMessage(
          `Solo puedes adjuntar hasta ${MAX_VEHICLE_PHOTOS} fotografías por vehículo.`
        );
      }
      onPendingInitialFilesChange(combined);
      return;
    }

    // Modo vehículo ya registrado: mostrar vista previa antes de confirmar subida
    const available = Math.max(0, MAX_VEHICLE_PHOTOS - photos.length - pendingAdds.length);
    if (available === 0) {
      setErrorMessage(
        `Ya alcanzaste el máximo de ${MAX_VEHICLE_PHOTOS} fotografías. Elimina o reemplaza una existente.`
      );
      return;
    }

    const accepted = validFiles.slice(0, available);
    if (validFiles.length > available) {
      setErrorMessage(
        `Solo se agregaron ${accepted.length} fotografía(s) para no superar el límite de ${MAX_VEHICLE_PHOTOS}.`
      );
    }

    const newPending: PendingFileItem[] = accepted.map((file) => ({
      id: `${crypto.randomUUID()}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setPendingAdds((prev) => [...prev, ...newPending]);
  };

  const handleRemovePendingAdd = (id: string) => {
    setPendingAdds((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleCancelAllPendingAdds = () => {
    pendingAdds.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setPendingAdds([]);
  };

  const handleConfirmUploadAdds = async () => {
    if (!vehiculoId || pendingAdds.length === 0 || isProcessing) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);

    const uploadedPhotos: VehiclePhoto[] = [];
    const failedItems: PendingFileItem[] = [];
    let lastError = "";

    for (let i = 0; i < pendingAdds.length; i++) {
      const item = pendingAdds[i];
      setUploadStatusText(
        `Subiendo fotografía ${i + 1} de ${pendingAdds.length}...`
      );
      setUploadProgress(5);

      try {
        const formData = new FormData();
        formData.append("vehiculoId", vehiculoId);
        formData.append("file", item.file);

        const res = await uploadFormDataWithProgress<{
          photo: VehiclePhoto;
          message: string;
        }>("/api/photos/vehicle", "POST", formData, setUploadProgress);

        uploadedPhotos.push(res.photo);
        URL.revokeObjectURL(item.previewUrl);
      } catch (err: unknown) {
        failedItems.push(item);
        lastError =
          err instanceof Error
            ? err.message
            : "Error de conexión al subir la fotografía.";
      }
    }

    if (uploadedPhotos.length > 0) {
      onPhotosChange([...photos, ...uploadedPhotos]);
      setSuccessMessage(
        uploadedPhotos.length === 1
          ? "Fotografía agregada correctamente"
          : `${uploadedPhotos.length} fotografías agregadas correctamente`
      );
    }

    setPendingAdds(failedItems);
    if (failedItems.length > 0) {
      setErrorMessage(
        `No se pudieron subir ${failedItems.length} fotografía(s): ${lastError}`
      );
    }

    setIsProcessing(false);
    setUploadProgress(0);
    setUploadStatusText("");
  };

  const handleStartReplace = (photo: VehiclePhoto) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setReplacingPhotoId(photo.id);
    replaceInputRef.current?.click();
  };

  const handleSelectReplaceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (replaceInputRef.current) replaceInputRef.current.value = "";

    if (!file || !replacingPhotoId) {
      setReplacingPhotoId(null);
      return;
    }

    const validation = validatePhotoFileClient(file);
    if (!validation.valid) {
      setErrorMessage(validation.error);
      setReplacingPhotoId(null);
      return;
    }

    const targetPhoto = photos.find((p) => p.id === replacingPhotoId);
    if (!targetPhoto) {
      setReplacingPhotoId(null);
      return;
    }

    if (replaceTarget?.previewUrl) {
      URL.revokeObjectURL(replaceTarget.previewUrl);
    }

    setReplaceTarget({
      photo: targetPhoto,
      newFile: file,
      previewUrl: URL.createObjectURL(file),
    });
    setReplacingPhotoId(null);
  };

  const handleConfirmReplace = async () => {
    if (!replaceTarget || isProcessing) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setUploadStatusText("Reemplazando fotografía...");
    setUploadProgress(5);

    try {
      const formData = new FormData();
      formData.append("photoId", replaceTarget.photo.id);
      formData.append("file", replaceTarget.newFile);

      const res = await uploadFormDataWithProgress<{
        photo: VehiclePhoto;
        message: string;
      }>("/api/photos/vehicle", "PUT", formData, setUploadProgress);

      // Actualizar únicamente la fotografía reemplazada conservando todas las demás
      const updatedList = photos.map((p) =>
        p.id === replaceTarget.photo.id ? res.photo : p
      );
      onPhotosChange(updatedList);

      URL.revokeObjectURL(replaceTarget.previewUrl);
      setReplaceTarget(null);
      setSuccessMessage(res.message || "Fotografía actualizada correctamente");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo reemplazar la fotografía. Verifica tu conexión e intenta nuevamente."
      );
    } finally {
      setIsProcessing(false);
      setUploadProgress(0);
      setUploadStatusText("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isProcessing) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);

    try {
      const res = await fetch(
        `/api/photos/vehicle?photoId=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.error || "No se pudo eliminar la fotografía. Intenta nuevamente."
        );
      }

      // Conservar las fotografías restantes
      const remaining = photos.filter((p) => p.id !== deleteTarget.id);
      onPhotosChange(remaining);
      setDeleteTarget(null);
      setSuccessMessage(data.message || "Fotografía eliminada correctamente");
    } catch (err: unknown) {
      setDeleteTarget(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Error de conexión al eliminar la fotografía. Verifica tu internet e intenta nuevamente."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-5">
      {/* Encabezado claro con identificación del vehículo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
        <div>
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-bold text-[#171717]">
              Fotografías del Vehículo
            </h3>
          </div>
          <p className="text-xs font-semibold text-zinc-600 mt-1">
            Vehículo: <span className="text-[#171717] font-bold">{vehicleLabel}</span>
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Formatos JPG, JPEG, PNG o WEBP · Máximo 5 MB por foto · Hasta {MAX_VEHICLE_PHOTOS} fotos (
            {currentCount}/{MAX_VEHICLE_PHOTOS} usadas)
          </p>
        </div>

        <div className="shrink-0">
          <input
            ref={addInputRef}
            type="file"
            multiple
            accept={IMAGE_ACCEPT_ATTRIBUTE}
            onChange={handleSelectAddFiles}
            disabled={isProcessing || remainingSlots === 0}
            className="hidden"
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept={IMAGE_ACCEPT_ATTRIBUTE}
            onChange={handleSelectReplaceFile}
            disabled={isProcessing}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            disabled={isProcessing || remainingSlots === 0}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#171717] hover:bg-zinc-800 text-white text-xs font-semibold transition shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>
              {currentCount === 0 ? "Subir fotografía" : "Agregar más fotos"}
            </span>
          </button>
        </div>
      </div>

      {/* Mensajes de error o éxito */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{errorMessage}</p>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <p className="font-bold">{successMessage}</p>
        </div>
      )}

      {/* Modo registro inicial: vistas previas antes de enviar el formulario del vehículo */}
      {!vehiculoId && (
        <div className="space-y-3">
          {initialPreviews.length === 0 ? (
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center bg-slate-50/70">
              <ImageIcon className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700">
                Aún no has seleccionado fotografías (opcional)
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Puedes registrar tu vehículo ahora y subir o editar sus fotos en cualquier momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {initialPreviews.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col"
                >
                  <div className="aspect-video bg-slate-100 relative overflow-hidden">
                    <img
                      src={item.previewUrl}
                      alt={`Vista previa ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {item.file.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatFileSize(item.file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!onPendingInitialFilesChange) return;
                        onPendingInitialFilesChange(
                          pendingInitialFiles.filter((_, i) => i !== idx)
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold transition shrink-0"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bandeja de vistas previas pendientes antes de guardar (vehículo registrado) */}
      {vehiculoId && pendingAdds.length > 0 && (
        <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#0F2449]">
                Vista previa antes de guardar ({pendingAdds.length}{" "}
                {pendingAdds.length === 1 ? "fotografía" : "fotografías"})
              </p>
              <p className="text-[11px] text-slate-600">
                Revisa las imágenes seleccionadas antes de confirmar la carga.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelAllPendingAdds}
                disabled={isProcessing}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmUploadAdds}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Subiendo...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Guardar fotografías</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {isProcessing && (
            <div className="space-y-1">
              <div className="w-full h-2 rounded-full bg-blue-200 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-[11px] font-bold text-blue-700">
                {uploadStatusText} ({uploadProgress}%)
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingAdds.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-blue-200 bg-white overflow-hidden"
              >
                <div className="aspect-video bg-slate-100 overflow-hidden">
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-slate-800 truncate">
                      {item.file.name}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {formatFileSize(item.file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePendingAdd(item.id)}
                    disabled={isProcessing}
                    aria-label="Quitar vista previa"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Galería de fotografías guardadas (vehículo registrado) */}
      {vehiculoId && (
        <>
          {photos.length === 0 ? (
            <div className="border-2 border-dashed border-zinc-200 rounded-3xl p-8 text-center bg-zinc-50/70">
              <ImageIcon className="w-10 h-10 text-zinc-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-[#171717]">
                Este vehículo aún no tiene fotografías
              </p>
              <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                Sube fotos claras de tu vehículo (frente, lateral y espacio de carga) para generar mayor confianza en los clientes.
              </p>
              <button
                type="button"
                onClick={() => addInputRef.current?.click()}
                disabled={isProcessing}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#171717] hover:bg-zinc-800 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-amber-400" />
                <span>Subir fotografía</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {photos.map((photo, index) => (
                <div
                  key={photo.id}
                  className="group rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col"
                >
                  <div className="relative aspect-video bg-slate-100 overflow-hidden">
                    <img
                      src={photo.url}
                      alt={`Fotografía ${index + 1} de ${vehicleLabel}`}
                      onClick={() => setLightboxIndex(index)}
                      className="w-full h-full object-cover cursor-pointer group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      aria-label="Ampliar fotografía"
                      title="Ampliar fotografía"
                      className="absolute top-2 right-2 p-2 rounded-lg bg-slate-900/70 hover:bg-slate-900 text-white transition"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-bold">
                      Foto {index + 1}
                    </span>
                  </div>

                  <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate font-medium">
                        {photo.fileName || `Imagen ${index + 1}`}
                      </span>
                      <span className="shrink-0 ml-2">
                        {formatFileSize(photo.fileSize)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleStartReplace(photo)}
                        disabled={isProcessing}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                        <span>Cambiar fotografía</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage(null);
                          setSuccessMessage(null);
                          setDeleteTarget(photo);
                        }}
                        disabled={isProcessing}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-[11px] font-bold transition disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar fotografía</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal de vista previa para reemplazar una fotografía específica */}
      {replaceTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-[#0F2449]">
                Confirmar reemplazo de fotografía
              </h4>
              <button
                type="button"
                onClick={() => {
                  if (isProcessing) return;
                  URL.revokeObjectURL(replaceTarget.previewUrl);
                  setReplaceTarget(null);
                }}
                disabled={isProcessing}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 transition disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Solo se reemplazará esta fotografía. Las demás fotografías de tu vehículo permanecerán intactas.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  Actual
                </span>
                <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={replaceTarget.photo.url}
                    alt="Fotografía actual"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-blue-600 uppercase">
                  Nueva vista previa
                </span>
                <div className="aspect-video rounded-xl overflow-hidden border-2 border-blue-400 bg-slate-100">
                  <img
                    src={replaceTarget.previewUrl}
                    alt="Nueva fotografía"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {isProcessing && (
              <div className="space-y-1">
                <div className="w-full h-2 rounded-full bg-blue-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-[11px] font-bold text-blue-700">
                  {uploadStatusText} ({uploadProgress}%)
                </p>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(replaceTarget.previewUrl);
                  setReplaceTarget(null);
                }}
                disabled={isProcessing}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmReplace}
                disabled={isProcessing}
                className="px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Guardar reemplazo</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación antes de eliminar una fotografía */}
      <ConfirmDeleteModal
        isOpen={deleteTarget !== null}
        title="Eliminar fotografía del vehículo"
        description="¿Estás seguro de que deseas eliminar esta fotografía? Las demás fotografías del vehículo se conservarán."
        previewUrl={deleteTarget?.url}
        isDeleting={isProcessing}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Visor ampliado (Lightbox) */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white">
              <span className="text-xs font-bold">
                {vehicleLabel} — Fotografía {lightboxIndex + 1} de {photos.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Cerrar visor"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-full flex items-center justify-center bg-black/40 rounded-2xl overflow-hidden max-h-[75vh]">
              <img
                src={photos[lightboxIndex].url}
                alt={`Fotografía ampliada ${lightboxIndex + 1}`}
                className="max-h-[75vh] w-auto object-contain"
              />

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + photos.length) % photos.length
                      )
                    }
                    aria-label="Fotografía anterior"
                    className="absolute left-3 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white transition"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % photos.length)
                    }
                    aria-label="Siguiente fotografía"
                    className="absolute right-3 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white transition"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
