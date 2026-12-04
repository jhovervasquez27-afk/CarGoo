"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import {
  Clock,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Loader2,
  ShieldCheck,
} from "lucide-react";

interface SolicitudCliente {
  id: string;
  categoria_vehiculo: VehicleCategory;
  descripcion_carga: string;
  requiere_ayudantes: boolean;
  origen_texto: string;
  destino_texto: string;
  distancia_km: number;
  fecha_servicio: string;
  hora_salida: string;
  precio_total: number;
  deposito_cliente: number;
  estado: "Pendiente" | "Asignado" | "Completado" | "Cancelado";
  created_at: string;
}

export default function ClientRequestsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [solicitudes, setSolicitudes] = useState<SolicitudCliente[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSolicitudes = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("solicitudes")
      .select("*")
      .eq("cliente_id", user.id)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setSolicitudes(data as SolicitudCliente[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      fetchSolicitudes();

      const channel = supabase
        .channel(`cliente-solicitudes-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "solicitudes",
            filter: `cliente_id=eq.${user.id}`,
          },
          () => {
            fetchSolicitudes();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [authLoading, user, fetchSolicitudes]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-slate-600 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Cargando tus solicitudes...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Seguimiento en Tiempo Real • HU-07
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0F2449]">Mis Solicitudes de Flete</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Visualiza el estado de tus traslados publicados y el depósito del 15% retenido.
          </p>
        </div>

        <Link
          href="/quote"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-xs shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Traslado</span>
        </Link>
      </div>

      {solicitudes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-lg font-bold text-slate-800">Aún no tienes solicitudes publicadas</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Cotiza un traslado y confírmalo con tu saldo virtual para que los transportistas disponibles puedan aceptarlo.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {solicitudes.map((sol) => {
            const vehiculo = VEHICLE_CONFIGS[sol.categoria_vehiculo] || VEHICLE_CONFIGS.camioneta;
            const efectivoRestante = Number(sol.precio_total) - Number(sol.deposito_cliente);

            return (
              <div
                key={sol.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-black text-[#0F2449]">{vehiculo.name}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs font-semibold text-slate-600">
                      {sol.fecha_servicio} ({sol.hora_salida.slice(0, 5)})
                    </span>
                  </div>

                  {sol.estado === "Pendiente" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Pendiente (Buscando transportista)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{sol.estado}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <p className="flex items-start gap-2 text-slate-700">
                      <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Origen:</strong> {sol.origen_texto}
                      </span>
                    </p>
                    <p className="flex items-start gap-2 text-slate-700">
                      <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Destino:</strong> {sol.destino_texto}
                      </span>
                    </p>
                    <p className="text-slate-600 pl-6">
                      <strong>Carga:</strong> "{sol.descripcion_carga}" ({sol.distancia_km} km)
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-semibold">Total del Flete:</span>
                      <span className="text-base font-black text-[#0F2449]">
                        S/ {Number(sol.precio_total).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-blue-700 mt-1">
                      <span className="flex items-center gap-1 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Depósito retenido (15%):
                      </span>
                      <span className="font-bold">S/ {Number(sol.deposito_cliente).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-emerald-700 mt-1">
                      <span>Pago en efectivo al finalizar (85%):</span>
                      <span className="font-bold">S/ {efectivoRestante.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}