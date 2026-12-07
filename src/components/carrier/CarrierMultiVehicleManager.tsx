"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory, MVP_VEHICLE_CATEGORIES } from "@/types/vehicle";
import CarrierVehicleForm from "@/components/carrier/CarrierVehicleForm";
import {
  Plus,
  Truck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  X,
  Power,
} from "lucide-react";

interface VehicleRow {
  id: string;
  categoria: VehicleCategory;
  placa: string;
  marca: string;
  modelo: string;
  capacidad_kg: number;
  operativo: boolean;
}

export default function CarrierMultiVehicleManager() {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [hasCarrierRecord, setHasCarrierRecord] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  const [categoria, setCategoria] = useState<VehicleCategory>("camioneta");
  const [placa, setPlaca] = useState("");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [capacidadKg, setCapacidadKg] = useState<number>(
    VEHICLE_CONFIGS.camioneta.maxCapacityKg
  );
  const [saving, setSaving] = useState(false);
  const [updatingOperativoId, setUpdatingOperativoId] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const loadVehicles = useCallback(async () => {
    if (!user) return;
    const [{ data: carrier }, { data: vehicleList }] = await Promise.all([
      supabase
        .from("transportistas")
        .select("id")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("vehiculos")
        .select("id, categoria, placa, marca, modelo, capacidad_kg, operativo")
        .eq("transportista_id", user.id)
        .order("created_at", { ascending: true }),
    ]);

    setHasCarrierRecord(!!carrier);
    setVehicles((vehicleList as VehicleRow[]) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) {
      Promise.resolve().then(() => void loadVehicles());
    }
  }, [user, loadVehicles]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback(null);

    const normalizedPlaca = placa.trim().toUpperCase();
    if (!/^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(normalizedPlaca)) {
      setFeedback({
        type: "error",
        text: "La placa debe tener el formato ABC-123.",
      });
      return;
    }

    if (marca.trim().length < 2 || modelo.trim().length < 2) {
      setFeedback({
        type: "error",
        text: "Ingresa la marca y el modelo del vehículo.",
      });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("vehiculos").insert({
        transportista_id: user.id,
        categoria,
        placa: normalizedPlaca,
        marca: marca.trim(),
        modelo: modelo.trim(),
        capacidad_kg: Number(capacidadKg),
      });

      if (error) {
        if (error.message.includes("vehiculos_transportista_id_key")) {
          throw new Error(
            "Tu base de datos aún tiene la restricción de un solo vehículo. Aplica la migración 20261204000000_allow_multiple_vehicles_per_carrier.sql en Supabase."
          );
        }
        throw error;
      }

      setPlaca("");
      setMarca("");
      setModelo("");
      setShowAddForm(false);
      await loadVehicles();
      setFeedback({
        type: "ok",
        text: `Vehículo ${normalizedPlaca} agregado a tu cuenta.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "No se pudo registrar el vehículo adicional.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOperativo = async (vehicle: VehicleRow) => {
    if (updatingOperativoId) return;
    setUpdatingOperativoId(vehicle.id);
    setFeedback(null);

    const next = !vehicle.operativo;
    const { error } = await supabase
      .from("vehiculos")
      .update({ operativo: next })
      .eq("id", vehicle.id);

    if (error) {
      setFeedback({
        type: "error",
        text: `No se pudo actualizar el estado de ${vehicle.placa}: ${error.message}`,
      });
    } else {
      setVehicles((prev) =>
        prev.map((item) =>
          item.id === vehicle.id ? { ...item, operativo: next } : item
        )
      );
      setFeedback({
        type: "ok",
        text: next
          ? `${vehicle.placa} ahora está operativa y puede recibir solicitudes.`
          : `${vehicle.placa} quedó fuera de servicio. No recibirá solicitudes hasta que la actives.`,
      });
    }

    setUpdatingOperativoId(null);
  };

  const handleDeleteVehicle = async (vehicleId: string, vehiclePlate: string) => {
    if (vehicles.length <= 1) {
      setFeedback({
        type: "error",
        text: "Debes mantener al menos un vehículo registrado en tu cuenta.",
      });
      return;
    }
    setFeedback(null);
    const { error } = await supabase
      .from("vehiculos")
      .delete()
      .eq("id", vehicleId);

    if (error) {
      setFeedback({
        type: "error",
        text: `No se pudo eliminar ${vehiclePlate}: ${error.message}`,
      });
      return;
    }

    await loadVehicles();
    setFeedback({
      type: "ok",
      text: `Vehículo ${vehiclePlate} eliminado.`,
    });
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-900" />
        <span>Cargando tus vehículos...</span>
      </div>
    );
  }

  if (!hasCarrierRecord || vehicles.length === 0) {
    return (
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
        <CarrierVehicleForm />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.02em] leading-tight text-zinc-900">
            Mis Vehículos ({vehicles.length})
          </h1>
          <p className="text-[15px] text-zinc-500 mt-1">
            Administra tus unidades propias. Solo las unidades operativas reciben
            solicitudes compatibles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[14px] font-bold px-5 py-3 rounded-full shadow-md shadow-black/10 transition-all cursor-pointer self-start sm:self-auto"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddForm ? "Cancelar" : "Agregar vehículo"}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-[14px] font-semibold flex items-center gap-2.5 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddVehicle}
          className="bg-white/95 backdrop-blur-md rounded-3xl border border-amber-500/30 shadow-[0_12px_40px_rgb(0,0,0,0.06)] p-6 sm:p-8 space-y-5"
        >
          <h2 className="text-[20px] font-bold text-zinc-900">
            Registrar unidad adicional
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Categoría
              </label>
              <select
                value={categoria}
                onChange={(e) => {
                  const next = e.target.value as VehicleCategory;
                  setCategoria(next);
                  setCapacidadKg(VEHICLE_CONFIGS[next].maxCapacityKg);
                }}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 text-[15px] text-zinc-900 outline-none focus:border-zinc-900"
              >
                {MVP_VEHICLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {VEHICLE_CONFIGS[cat].name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Placa (Ej. ABC-123)
              </label>
              <input
                type="text"
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                placeholder="ABC-123"
                maxLength={7}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 text-[15px] text-zinc-900 uppercase outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Marca
              </label>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej. Toyota"
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 text-[15px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Modelo
              </label>
              <input
                type="text"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ej. Hilux"
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 text-[15px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Capacidad (kg)
              </label>
              <input
                type="number"
                value={capacidadKg}
                onChange={(e) => setCapacidadKg(Number(e.target.value))}
                min={50}
                max={10000}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 text-[15px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[15px] font-bold px-6 py-3 rounded-full transition cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{saving ? "Guardando..." : "Guardar vehículo"}</span>
          </button>
        </form>
      )}

      {/* Tarjetas de vehículos alternando oscuro + blanco redondeado */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {vehicles.map((veh, idx) => {
          const isFirst = idx === 0;
          return (
            <div
              key={veh.id}
              className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 hover:-translate-y-1 ${
                isFirst
                  ? "bg-[#171717] text-white shadow-xl shadow-black/10"
                  : "bg-white/95 backdrop-blur-md text-zinc-900 border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                      isFirst
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-amber-50 text-amber-600"
                    }`}
                  >
                    <Truck className="w-5 h-5" />
                  </span>
                  <div>
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider block ${
                        isFirst ? "text-amber-400" : "text-amber-600"
                      }`}
                    >
                      Unidad {idx + 1}
                    </span>
                    <p
                      className={`text-[13px] font-semibold ${
                        isFirst ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      {VEHICLE_CONFIGS[veh.categoria]?.name || veh.categoria}
                    </p>
                  </div>
                </div>

                {vehicles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteVehicle(veh.id, veh.placa)}
                    title="Eliminar vehículo"
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                      isFirst
                        ? "bg-white/10 text-zinc-300 hover:bg-red-500/20 hover:text-red-300"
                        : "bg-zinc-100 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div>
                <h3 className="text-[22px] font-bold leading-tight">
                  {veh.marca} {veh.modelo}
                </h3>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full ${
                      isFirst
                        ? "bg-white/10 text-white"
                        : "bg-[#f5f5f7] text-zinc-800"
                    }`}
                  >
                    Placa: {veh.placa}
                  </span>
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full ${
                      isFirst
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {veh.capacidad_kg} kg
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleOperativo(veh)}
                  disabled={updatingOperativoId === veh.id}
                  aria-pressed={veh.operativo}
                  title={
                    veh.operativo
                      ? "Marcar unidad como no operativa"
                      : "Marcar unidad como operativa"
                  }
                  className={`mt-4 w-full inline-flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border text-[12px] font-bold transition cursor-pointer disabled:opacity-60 ${
                    veh.operativo
                      ? isFirst
                        ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25"
                        : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                      : isFirst
                      ? "bg-white/5 border-white/15 text-zinc-400 hover:bg-white/10"
                      : "bg-zinc-50 border-zinc-200 text-zinc-500 hover:bg-zinc-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {updatingOperativoId === veh.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Power className="w-4 h-4" />
                    )}
                    {veh.operativo ? "Operativa" : "No operativa"}
                  </span>

                  <span
                    className={`relative w-10 h-5 rounded-full transition ${
                      veh.operativo
                        ? "bg-emerald-500"
                        : isFirst
                        ? "bg-white/20"
                        : "bg-zinc-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                        veh.operativo ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Editor detallado y fotos en tarjeta redondeada */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
        <CarrierVehicleForm />
      </div>
    </div>
  );
}
