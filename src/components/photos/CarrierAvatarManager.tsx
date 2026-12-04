"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Upload,
  User,
  X,
  Loader2,
} from "lucide-react";
import {
  IMAGE_ACCEPT_ATTRIBUTE,
  formatFileSize,
  validatePhotoFileClient,
} from "@/lib/photos/validation";
import { uploadFormDataWithProgress } from "@/lib/photos/uploadClient";
import ConfirmDeleteModal from "@/components/photos/ConfirmDeleteModal";

interface CarrierAvatarManagerProps {
  fullName: string;
  avatarUrl?: string | null;
  onAvatarUpdated: (newUrl: string | null, newPath?: string | null) => Promise<void> | void;
}

export default function CarrierAvatarManager({
  fullName,
  avatarUrl,
  onAvatarUpdated,
}: CarrierAvatarManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Limpiar object URL al cambiar o desmontar
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Evitar pérdida accidental si hay una vista previa sin guardar o carga en curso
  useEffect(() => {
    if (!pendingFile && !isProcessing) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [pendingFile, isProcessing]);

  const clearPending = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPendingFile(null);
    setPreviewUrl(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validatePhotoFileClient(file);
    if (!validation.valid) {
      setErrorMessage(validation.error);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleConfirmUpload = async () => {
    if (!pendingFile || isProcessing) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setUploadProgress(5);

    try {
      const formData = new FormData();
      formData.append("file", pendingFile);

      const response = await uploadFormDataWithProgress<{
        avatarPath: string | null;
        avatarUrl: string | null;
        message: string;
      }>("/api/photos/carrier", "POST", formData, setUploadProgress);

      await onAvatarUpdated(response.avatarUrl, response.avatarPath);
      clearPending();
      setSuccessMessage(response.message || "Fotografía actualizada correctamente");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la fotografía. Verifica tu conexión e intenta nuevamente."
      );
      setUploadProgress(0);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isProcessing) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);

    try {
      const res = await fetch("/api/photos/carrier", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.error || "No se pudo eliminar la fotografía. Intenta nuevamente."
        );
      }

      await onAvatarUpdated(null, null);
      setIsDeleteModalOpen(false);
      setSuccessMessage(data.message || "Fotografía eliminada correctamente");
    } catch (err: unknown) {
      setIsDeleteModalOpen(false);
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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        {/* Avatar actual o predeterminado */}
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={`Fotografía de perfil de ${fullName}`}
              className="w-full h-full rounded-3xl object-cover ring-2 ring-amber-400/40 shadow-md bg-zinc-100"
            />
          ) : (
            <div
              aria-label="Avatar predeterminado"
              className="w-full h-full rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex flex-col items-center justify-center font-bold shadow-md shadow-orange-500/15"
            >
              <User className="w-9 h-9" />
              <span className="text-[10px] uppercase tracking-wider mt-0.5 text-zinc-900/80">
                Sin foto
              </span>
            </div>
          )}

          {/* Botón rápido visible sobre el avatar para editar */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            title={avatarUrl ? "Cambiar fotografía" : "Subir fotografía"}
            aria-label={avatarUrl ? "Cambiar fotografía" : "Subir fotografía"}
            className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#171717] hover:bg-zinc-800 text-amber-400 flex items-center justify-center shadow-lg border-2 border-white transition disabled:opacity-50 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

        {/* Botones claros y accesibles */}
        <div className="flex-1 space-y-2.5">
          <div>
            <p className="text-xs font-bold text-[#171717]">
              Fotografía de perfil
            </p>
            <p className="text-[11px] text-zinc-500">
              Formatos permitidos: JPG, JPEG, PNG o WEBP (máximo 5 MB).
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT_ATTRIBUTE}
            onChange={handleFileSelect}
            disabled={isProcessing}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#171717] hover:bg-zinc-800 text-white text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>{avatarUrl ? "Cambiar fotografía" : "Subir fotografía"}</span>
            </button>

            {avatarUrl && (
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setIsDeleteModalOpen(true);
                }}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar fotografía</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Vista previa antes de confirmar la carga */}
      {pendingFile && previewUrl && (
        <div className="p-5 rounded-3xl bg-amber-50/70 border border-amber-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#171717]">
              Vista previa de la nueva fotografía
            </span>
            <button
              type="button"
              onClick={clearPending}
              disabled={isProcessing}
              aria-label="Cancelar selección"
              className="p-1.5 rounded-full text-zinc-500 hover:bg-amber-100 transition disabled:opacity-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <img
              src={previewUrl}
              alt="Vista previa de nueva foto de perfil"
              className="w-24 h-24 rounded-2xl object-cover border border-amber-300 bg-white shrink-0"
            />
            <div className="flex-1 w-full space-y-2 text-center sm:text-left">
              <p className="text-xs font-bold text-[#171717] truncate">{pendingFile.name}</p>
              <p className="text-[11px] text-zinc-600">
                Tamaño: {formatFileSize(pendingFile.size)}
              </p>

              {isProcessing && (
                <div className="space-y-1">
                  <div className="w-full h-2 rounded-full bg-amber-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-bold text-amber-800">
                    Subiendo fotografía... {uploadProgress}%
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmUpload}
                  disabled={isProcessing}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 text-xs font-bold transition disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Guardar fotografía</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={clearPending}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mensajes de error o éxito */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{errorMessage}</p>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <p className="font-bold">{successMessage}</p>
        </div>
      )}

      {/* Modal de confirmación antes de eliminar */}
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        title="Eliminar fotografía de perfil"
        description="¿Estás seguro de que deseas eliminar tu fotografía de perfil? Tu cuenta mostrará el avatar predeterminado hasta que subas una nueva."
        previewUrl={avatarUrl}
        isDeleting={isProcessing}
        onConfirm={handleConfirmDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
}
