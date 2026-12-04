"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import RoleProfileBar from "@/components/ui/RoleProfileBar";
import {
  Clock,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Loader2,
  ShieldCheck,
  Calculator,
  UserCog,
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
      let active = true;
      supabase
        .from("solicitudes")
        .select("*")
        .eq("cliente_id", user.id)
        .order("created_at", { ascending: false })
        .then(({ data, error }) => {
          if (!active) return;
          if (!error && data) {
            setSolicitudes(data as SolicitudCliente[]);
          }
          setLoading(false);
        });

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
            void fetchSolicitudes();
          }
        )
        .subscribe();

      return () => {
        active = false;
        supabase.removeChannel(channel);
      };
    }
  }, [authLoading, user, fetchSolicitudes]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-zinc-600 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#171717]" />
        <span>Cargando tus solicitudes...</span>
      </div>
    );
  }

  const content = (
    <div className="max-w-[1360px] mx-auto px-5 sm:px-9 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-[#171717]">
            Mis Solicitudes de Traslado
          </h1>
          <p className="text-[14px] text-zinc-500 mt-1">
            Visualiza el estado de tus solicitudes publicadas y la garantía del 15% retenida.
          </p>
        </div>

        <Link
          href="/panel/cliente"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#171717] hover:bg-zinc-800 text-white font-semibold text-xs shadow-lg shadow-black/10 transition shrink-0"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          <span>Nuevo Traslado</span>
        </Link>
      </div>

      {solicitudes.length === 0 ? (
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-12 text-center space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200/60 flex items-center justify-center mx-auto">
            <Package className="w-8 h-8 text-amber-500" />
          </div>
          <h2 className="text-xl font-bold text-[#171717]">Aún no tienes solicitudes publicadas</h2>
          <p className="text-sm text-zinc-500 max-w-md mx-auto">
            Cotiza un traslado y confírmalo con tu saldo virtual para que los transportistas disponibles puedan aceptarlo.
          </p>
          <Link
            href="/panel/cliente"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 font-bold text-xs shadow-md shadow-orange-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Crear primera cotización</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {solicitudes.map((sol) => {
            const vehiculo = VEHICLE_CONFIGS[sol.categoria_vehiculo] || VEHICLE_CONFIGS.camioneta;
            const efectivoRestante = Number(sol.precio_total) - Number(sol.deposito_cliente);

            return (
              <div
                key={sol.id}
                className="bg-white/95 backdrop-blur-md rounded-3xl border border-zinc-200/80 p-6 sm:p-7 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                  <div className="flex items-center gap-3">
                    <span className="px-3.5 py-1 rounded-full bg-[#171717] text-white text-xs font-bold">
                      {vehiculo.name}
                    </span>
                    <span className="text-xs font-semibold text-zinc-500">
                      {sol.fecha_servicio} · {sol.hora_salida.slice(0, 5)}
                    </span>
                  </div>

                  {sol.estado === "Pendiente" ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Pendiente (Buscando conductor)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{sol.estado}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
                  <div className="md:col-span-7 space-y-2.5">
                    <p className="flex items-start gap-2.5 text-zinc-700">
                      <MapPin className="w-4 h-4 text-[#171717] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#171717]">Origen:</strong> {sol.origen_texto}
                      </span>
                    </p>
                    <p className="flex items-start gap-2.5 text-zinc-700">
                      <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#171717]">Destino:</strong> {sol.destino_texto}
                      </span>
                    </p>
                    <p className="text-zinc-600 pl-6">
                      <strong className="text-[#171717]">Carga:</strong> &ldquo;{sol.descripcion_carga}&rdquo; ({sol.distancia_km} km)
                    </p>
                  </div>

                  <div className="md:col-span-5 p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 flex flex-col justify-between space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500 font-semibold">Total del Traslado:</span>
                      <span className="text-lg font-bold text-[#171717]">
                        S/ {Number(sol.precio_total).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-amber-700">
                      <span className="flex items-center gap-1.5 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Garantía retenida (15%):
                      </span>
                      <span className="font-bold">S/ {Number(sol.deposito_cliente).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-emerald-700">
                      <span>Pago directo al conductor (85%):</span>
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

  if (!user) {
    return content;
  }

  return (
    <RoleProfileBar
      user={user}
      tabs={[
        {
          id: "new",
          label: "Cotizar",
          href: "/panel/cliente",
          icon: <Calculator className="w-5 h-5" />,
        },
        {
          id: "history",
          label: "Historial",
          href: "/requests",
          icon: <Clock className="w-5 h-5" />,
          active: true,
        },
        {
          id: "profile",
          label: "Mi Perfil",
          href: "/panel/cliente",
          icon: <UserCog className="w-5 h-5" />,
        },
      ]}
    >
      {content}
    </RoleProfileBar>
  );
}