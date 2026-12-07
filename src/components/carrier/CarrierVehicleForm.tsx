"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VehicleCategory, MVP_VEHICLE_CATEGORIES, VehiclePhoto } from "@/types/vehicle";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VEHICLE_PHOTOS_BUCKET, getStoragePublicUrl } from "@/lib/photos/validation";
import { uploadFormDataWithProgress } from "@/lib/photos/uploadClient";
import VehiclePhotoGallery from "@/components/photos/VehiclePhotoGallery";
import {
  Truck,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  FileText,
  Tag,
  Scale,
  Car,
  ArrowRight,
  Info,
  Edit3,
} from "lucide-react";

export default function CarrierVehicleForm() {
  const { user, isLoading: authLoading } = useAuth();

  // Estados del formulario de vehículo
  const [licencia, setLicencia] = useState("");
  const [categoria, setCategoria] = useState<VehicleCategory>("camioneta");
  const [placa, setPlaca] = useState("");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [capacidadKg, setCapacidadKg] = useState<number>(VEHICLE_CONFIGS.camioneta.maxCapacityKg);

  // Estados de control
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingExisting, setIsLoadingExisting] = useState(true);

  // Datos existentes si ya está registrado
  const [existingRecord, setExistingRecord] = useState<{
    licencia: string;
    isHabilitado: boolean;
    vehiculo: {
      id: string;
      categoria: VehicleCategory;
      placa: string;
      marca: string;
      modelo: string;
      capacidadKg: number;
      operativo: boolean;
    } | null;
  } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [vehiclePhotos, setVehiclePhotos] = useState<VehiclePhoto[]>([]);
  const [pendingInitialVehicleFiles, setPendingInitialVehicleFiles] = useState<File[]>([]);

  // Auto-ajustar capacidad sugerida al cambiar de categoría
  const handleCategoryChange = (cat: VehicleCategory) => {
    setCategoria(cat);
    if (!isEditing && !existingRecord) {
      setCapacidadKg(VEHICLE_CONFIGS[cat].maxCapacityKg);
    }
  };

  // Cargar registro existente del transportista
  useEffect(() => {
    if (!user) {
      Promise.resolve().then(() => setIsLoadingExisting(false));
      return;
    }

    const fetchCarrierData = async () => {
      try {
        // Consultar registro en public.transportistas
        const { data: carrierData, error: carrierErr } = await supabase
          .from("transportistas")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (carrierData && !carrierErr) {
          // Consultar vehículo principal asociado en public.vehiculos
          const { data: vehicleData } = await supabase
            .from("vehiculos")
            .select("*")
            .eq("transportista_id", user.id)
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();

          setExistingRecord({
            licencia: carrierData.licencia,
            isHabilitado: carrierData.is_habilitado,
            vehiculo: vehicleData
              ? {
                  id: vehicleData.id,
                  categoria: vehicleData.categoria as VehicleCategory,
                  placa: vehicleData.placa,
                  marca: vehicleData.marca,
                  modelo: vehicleData.modelo,
                  capacidadKg: vehicleData.capacidad_kg,
                  operativo: vehicleData.operativo ?? true,
                }
              : null,
          });

          // Prellenar campos
          setLicencia(carrierData.licencia);
          if (vehicleData) {
            setCategoria(vehicleData.categoria as VehicleCategory);
            setPlaca(vehicleData.placa);
            setMarca(vehicleData.marca);
            setModelo(vehicleData.modelo);
            setCapacidadKg(vehicleData.capacidad_kg);

            // Cargar galería de fotografías del vehículo
            const { data: photoRows } = await supabase
              .from("vehiculo_fotos")
              .select("*")
              .eq("vehiculo_id", vehicleData.id)
              .eq("transportista_id", user.id)
              .order("sort_order", { ascending: true })
              .order("created_at", { ascending: true });

            if (photoRows) {
              setVehiclePhotos(
                photoRows.map((row) => ({
                  id: row.id,
                  vehiculoId: row.vehiculo_id,
                  transportistaId: row.transportista_id,
                  storagePath: row.storage_path,
                  url: getStoragePublicUrl(VEHICLE_PHOTOS_BUCKET, row.storage_path) || "",
                  fileName: row.file_name,
                  mimeType: row.mime_type,
                  fileSize: row.file_size,
                  sortOrder: row.sort_order,
                  createdAt: row.created_at,
                  updatedAt: row.updated_at,
                }))
              );
            }
          }
        }
      } catch (err) {
        console.error("Error al consultar datos existentes:", err);
      } finally {
        setIsLoadingExisting(false);
      }
    };

    fetchCarrierData();
  }, [user]);

  // Validaciones del formulario (Criterio E2)
  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!licencia.trim()) {
      errs.licencia = "El número de licencia de conducir es obligatorio.";
    } else if (licencia.trim().length < 5) {
      errs.licencia = "La licencia debe tener al menos 5 caracteres válidos.";
    }

    if (!placa.trim()) {
      errs.placa = "La placa del vehículo es obligatoria para operar.";
    } else if (!/^[A-Z0-9-]{6,8}$/.test(placa.trim().toUpperCase())) {
      errs.placa = "Ingresa una placa válida (ej. ABC-123 o 1234-AB).";
    }

    if (!marca.trim()) {
      errs.marca = "La marca del vehículo es obligatoria (ej. Toyota, Hyundai).";
    }

    if (!modelo.trim()) {
      errs.modelo = "El modelo del vehículo es obligatorio (ej. Hilux, Porter).";
    }

    if (!capacidadKg || capacidadKg <= 0) {
      errs.capacidadKg = "La capacidad de carga debe ser mayor a 0 kg.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    if (!user) {
      setServerError("Debes tener una sesión de transportista activa para registrar tu vehículo.");
      return;
    }

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    const cleanPlate = placa.trim().toUpperCase();

    try {
      // 1. Guardar o actualizar registro en public.transportistas
      // Nota: is_habilitado se gestiona mediante el trigger de integridad y solo es true cuando el vehículo queda registrado.
      const { error: carrierError } = await supabase
        .from("transportistas")
        .upsert(
          {
            id: user.id,
            licencia: licencia.trim().toUpperCase(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (carrierError) {
        if (carrierError.message.includes("violates unique constraint") || carrierError.code === "23505") {
          setServerError("El número de licencia ya se encuentra registrado con otra cuenta.");
        } else {
          setServerError(`Error al guardar licencia: ${carrierError.message}`);
        }
        setIsSubmitting(false);
        return;
      }

      // 2. Guardar o actualizar vehículo en public.vehiculos
      const vehiclePayload = {
        transportista_id: user.id,
        categoria,
        placa: cleanPlate,
        marca: marca.trim(),
        modelo: modelo.trim(),
        capacidad_kg: Number(capacidadKg),
        updated_at: new Date().toISOString(),
      };

      const { data: savedVehicle, error: vehicleError } = existingRecord?.vehiculo?.id
        ? await supabase
            .from("vehiculos")
            .update(vehiclePayload)
            .eq("id", existingRecord.vehiculo.id)
            .select()
            .single()
        : await supabase
            .from("vehiculos")
            .insert(vehiclePayload)
            .select()
            .single();

      if (vehicleError) {
        if (vehicleError.message.includes("violates unique constraint") || vehicleError.code === "23505") {
          setServerError("La placa ingresada ya se encuentra registrada en la plataforma.");
        } else {
          setServerError(`Error al guardar vehículo: ${vehicleError.message}`);
        }
        // La licencia quedó registrada, pero sin vehículo el transportista NO está habilitado
        setExistingRecord((prev) => ({
          licencia: licencia.trim().toUpperCase(),
          isHabilitado: false,
          vehiculo: prev?.vehiculo || null,
        }));
        setIsSubmitting(false);
        return;
      }

      // Subir fotografías iniciales si el usuario las seleccionó durante el registro
      if (!existingRecord?.vehiculo && pendingInitialVehicleFiles.length > 0) {
        const uploaded: VehiclePhoto[] = [];
        const failedFiles: File[] = [];
        for (const file of pendingInitialVehicleFiles) {
          try {
            const fd = new FormData();
            fd.append("vehiculoId", savedVehicle.id);
            fd.append("file", file);
            const res = await uploadFormDataWithProgress<{ photo: VehiclePhoto }>(
              "/api/photos/vehicle",
              "POST",
              fd
            );
            uploaded.push(res.photo);
          } catch {
            failedFiles.push(file);
          }
        }
        if (uploaded.length > 0) {
          setVehiclePhotos((prev) => [...prev, ...uploaded]);
        }
        setPendingInitialVehicleFiles(failedFiles);
        if (failedFiles.length > 0) {
          setServerError(
            `El vehículo se registró correctamente, pero ${failedFiles.length} fotografía(s) no se pudieron subir. Puedes agregarlas nuevamente en la galería inferior.`
          );
        }
      }

      // Éxito: Actualizar estado local
      setSuccessMessage("¡Vehículo asociado exitosamente! Tu cuenta quedó habilitada para recibir fletes.");
      setExistingRecord({
        licencia: licencia.trim().toUpperCase(),
        isHabilitado: true,
        vehiculo: {
          id: savedVehicle.id,
          categoria: savedVehicle.categoria as VehicleCategory,
          placa: savedVehicle.placa,
          marca: savedVehicle.marca,
          modelo: savedVehicle.modelo,
          capacidadKg: savedVehicle.capacidad_kg,
          operativo: savedVehicle.operativo ?? true,
        },
      });
      setIsEditing(false);
    } catch (err: unknown) {
      setServerError(
        err instanceof Error ? err.message : "Ocurrió un error inesperado al registrar el vehículo."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || isLoadingExisting) {
    return (
      <div className="w-full max-w-2xl mx-auto p-12 text-center bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-zinc-200 border-t-[#171717] mb-3" />
        <p className="text-sm font-semibold text-zinc-600">Cargando perfil del transportista...</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* 1. Tarjeta informativa y fotografía de perfil del transportista */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-bold text-[#171717]">
                {user?.fullName || "Transportista"}
              </h1>
              <span className="text-[10px] uppercase font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Transportista
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">{user?.email}</p>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
              Teléfono de contacto
            </span>
            <span className="text-xs font-bold text-[#171717]">
              {user?.phone || "No especificado"}
            </span>
          </div>
        </div>

        {/* Aviso informativo */}
        <div className="p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 text-xs text-zinc-600 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Los datos vehiculares habilitan tu cuenta para recibir solicitudes compatibles dentro de la red CarGoo en Huamanga.
          </p>
        </div>
      </div>

      {/* 2. Visualización si el vehículo ya está registrado y no se está editando */}
      {existingRecord?.vehiculo && !isEditing ? (
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-200/80 p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold mb-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Conductor y Unidad Habilitada</span>
              </div>
              <h2 className="text-xl font-bold text-[#171717]">Unidad Principal Registrada</h2>
            </div>
            <button
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-white text-[#171717] font-semibold text-xs transition cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-amber-600" />
              <span>Modificar Datos</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#171717] text-white">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                Licencia de Conducir
              </span>
              <span className="text-base font-bold text-white mt-1 block font-mono">
                {existingRecord.licencia}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950">
              <span className="text-[11px] font-bold text-zinc-900/70 uppercase tracking-wider block">
                Placa Vehicular
              </span>
              <span className="text-base font-extrabold mt-1 block font-mono tracking-wider">
                {existingRecord.vehiculo.placa}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                Modalidad
              </span>
              <span className="text-sm font-bold text-[#171717] mt-1 block">
                {VEHICLE_CONFIGS[existingRecord.vehiculo.categoria]?.name || existingRecord.vehiculo.categoria}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                Marca / Modelo
              </span>
              <span className="text-sm font-bold text-[#171717] mt-1 block">
                {existingRecord.vehiculo.marca} {existingRecord.vehiculo.modelo}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                Capacidad Máxima
              </span>
              <span className="text-sm font-bold text-emerald-700 mt-1 block">
                {existingRecord.vehiculo.capacidadKg.toLocaleString()} kg
              </span>
            </div>

            <div
              className={`p-4 rounded-2xl border flex items-center justify-between ${
                existingRecord.vehiculo.operativo
                  ? "bg-emerald-50/70 border-emerald-200"
                  : "bg-zinc-50 border-zinc-200"
              }`}
            >
              <div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider block ${
                    existingRecord.vehiculo.operativo
                      ? "text-emerald-800"
                      : "text-zinc-500"
                  }`}
                >
                  Estado Operativo
                </span>
                <span
                  className={`text-xs font-bold mt-0.5 block ${
                    existingRecord.vehiculo.operativo
                      ? "text-emerald-700"
                      : "text-zinc-500"
                  }`}
                >
                  {existingRecord.vehiculo.operativo
                    ? "Recibiendo solicitudes"
                    : "Fuera de servicio"}
                </span>
              </div>
              {existingRecord.vehiculo.operativo ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              ) : (
                <AlertCircle className="w-6 h-6 text-zinc-400" />
              )}
            </div>
          </div>
        </div>
      ) : (
        /* 3. Formulario de registro/edición de vehículo */
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#171717]">
              {existingRecord?.vehiculo ? "Actualizar Datos del Vehículo" : "Registro de Tu Primera Unidad"}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1">
              Completa los datos de tu vehículo y licencia para quedar habilitado en el sistema.
            </p>
          </div>

          {/* Banner de Error */}
          {serverError && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{serverError}</p>
            </div>
          )}

          {/* Banner de Éxito */}
          {successMessage && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="font-bold">{successMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Licencia de Conducir */}
            <div>
              <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                Número de Licencia de Conducir (Brevete) *
              </label>
              <div className="relative">
                <FileText className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={licencia}
                  onChange={(e) => setLicencia(e.target.value.toUpperCase())}
                  placeholder="Ej. Q12345678"
                  className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-sm text-[#171717] bg-zinc-50/70 focus:bg-white uppercase font-mono placeholder:font-sans placeholder:normal-case focus:outline-none transition-all ${
                    errors.licencia
                      ? "border-red-400 bg-red-50/30 focus:border-red-500"
                      : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                  }`}
                />
              </div>
              {errors.licencia && (
                <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.licencia}
                </p>
              )}
            </div>

            {/* Modalidad del Vehículo */}
            <div>
              <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-2.5">
                Tipo / Modalidad del Vehículo *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {MVP_VEHICLE_CATEGORIES.map((cat) => {
                  const config = VEHICLE_CONFIGS[cat];
                  const isSelected = categoria === cat;
                  return (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => handleCategoryChange(cat)}
                      className={`p-4 rounded-2xl text-left flex flex-col justify-between transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#171717] text-white shadow-md ring-2 ring-amber-400/50"
                          : "bg-zinc-50 border border-zinc-200 hover:border-amber-300 text-[#171717]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Truck className={`w-5 h-5 ${isSelected ? "text-amber-400" : "text-zinc-400"}`} />
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                            isSelected ? "border-amber-400 bg-amber-400" : "border-zinc-300"
                          }`}
                        >
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#171717]" />}
                        </span>
                      </div>
                      <div>
                        <p className={`text-xs font-bold ${isSelected ? "text-white" : "text-[#171717]"}`}>
                          {config.name}
                        </p>
                        <p className={`text-[11px] mt-0.5 line-clamp-1 ${isSelected ? "text-zinc-400" : "text-zinc-500"}`}>
                          Hasta {config.maxCapacityKg} kg
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Placa y Capacidad */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Placa */}
              <div>
                <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                  Placa del Vehículo *
                </label>
                <div className="relative">
                  <Tag className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={8}
                    value={placa}
                    onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                    placeholder="ABC-123"
                    className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-sm text-[#171717] bg-zinc-50/70 focus:bg-white uppercase font-mono tracking-wider placeholder:normal-case placeholder:font-sans focus:outline-none transition-all ${
                      errors.placa
                        ? "border-red-400 bg-red-50/30 focus:border-red-500"
                        : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                    }`}
                  />
                </div>
                {errors.placa && (
                  <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errors.placa}
                  </p>
                )}
              </div>

              {/* Capacidad en Kg */}
              <div>
                <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                  Capacidad de Carga (kg) *
                </label>
                <div className="relative">
                  <Scale className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={1}
                    value={capacidadKg}
                    onChange={(e) => setCapacidadKg(Number(e.target.value))}
                    placeholder="Ej. 1000"
                    className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-sm text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all ${
                      errors.capacidadKg
                        ? "border-red-400 bg-red-50/30 focus:border-red-500"
                        : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                    }`}
                  />
                </div>
                {errors.capacidadKg && (
                  <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errors.capacidadKg}
                  </p>
                )}
              </div>
            </div>

            {/* Marca y Modelo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                  Marca *
                </label>
                <div className="relative">
                  <Car className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    placeholder="Ej. Toyota, Hyundai, Bajaj"
                    className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-sm text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all ${
                      errors.marca
                        ? "border-red-400 bg-red-50/30 focus:border-red-500"
                        : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                    }`}
                  />
                </div>
                {errors.marca && (
                  <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errors.marca}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12px] font-bold text-zinc-600 uppercase tracking-wider mb-1.5">
                  Modelo *
                </label>
                <div className="relative">
                  <Car className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                    placeholder="Ej. Hilux, Porter, Torito"
                    className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-sm text-[#171717] bg-zinc-50/70 focus:bg-white focus:outline-none transition-all ${
                      errors.modelo
                        ? "border-red-400 bg-red-50/30 focus:border-red-500"
                        : "border-zinc-200 focus:border-[#171717] focus:ring-2 focus:ring-amber-400/25"
                    }`}
                  />
                </div>
                {errors.modelo && (
                  <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errors.modelo}
                  </p>
                )}
              </div>
            </div>

            {/* Galería inicial opcional si aún no se registra el vehículo */}
            {!existingRecord?.vehiculo && (
              <VehiclePhotoGallery
                vehicleLabel={
                  marca || modelo || placa
                    ? `${marca || "Vehículo"} ${modelo} ${placa ? `• Placa ${placa.toUpperCase()}` : ""}`.trim()
                    : "Nuevo vehículo por registrar"
                }
                photos={[]}
                onPhotosChange={() => {}}
                pendingInitialFiles={pendingInitialVehicleFiles}
                onPendingInitialFilesChange={setPendingInitialVehicleFiles}
              />
            )}

            {/* Botones de acción */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-zinc-100">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="w-full sm:w-auto px-5 py-3 rounded-full border border-zinc-200 font-semibold text-xs text-zinc-600 hover:bg-zinc-50 transition cursor-pointer"
                >
                  Cancelar Edición
                </button>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full sm:w-auto px-7 py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg cursor-pointer ${
                  isSubmitting
                    ? "bg-zinc-200 text-zinc-400 cursor-not-allowed shadow-none"
                    : "bg-[#171717] hover:bg-zinc-800 text-white shadow-black/10 active:scale-[0.99]"
                }`}
              >
                {isSubmitting ? (
                  <span>Guardando registro...</span>
                ) : (
                  <>
                    <span>{existingRecord?.vehiculo ? "Actualizar Vehículo" : "Completar Registro y Habilitar"}</span>
                    <ArrowRight className="w-4 h-4 text-amber-400" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. Galería de fotografías del vehículo registrado */}
      {existingRecord?.vehiculo && (
        <VehiclePhotoGallery
          vehiculoId={existingRecord.vehiculo.id}
          vehicleLabel={`${existingRecord.vehiculo.marca} ${existingRecord.vehiculo.modelo} • Placa ${existingRecord.vehiculo.placa}`}
          photos={vehiclePhotos}
          onPhotosChange={setVehiclePhotos}
        />
      )}
    </div>
  );
}
