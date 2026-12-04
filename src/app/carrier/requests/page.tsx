"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import {
  Truck,
  MapPin,
  Clock,
  CheckCircle2,
  Phone,
  User,
  Wallet,
  AlertCircle,
  Loader2,
  Radio,
} from "lucide-react";

interface SolicitudPanel {
  id: string;
  cliente_id: string;
  transportista_id: string | null;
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
  garantia_transportista: number;
  estado: "Pendiente" | "Asignado" | "Completado" | "Cancelado";
  created_at: string;
  cliente?: {
    full_name: string;
    phone: string | null;
    email: string;
  };
}

export default function CarrierRequestsPage() {
  const { user, isLoading: authLoading, refreshProfile } = useAuth();
  const [solicitudes, setSolicitudes] = useState<SolicitudPanel[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

const fetchSolicitudes = useCallback(async () => {
  if (!user) return;
  const { data, error } = await supabase
    .from("solicitudes")
    .select(
      `
      *,
      cliente:usuarios!solicitudes_cliente_id_fkey (
        full_name,
        phone,
        email
      )
    `
    )
    .in("estado", ["Pendiente", "Asignado"])
    .order("created_at", { ascending: false });

  if (error) {
    setFeedback({ tipo: "error", texto: `Error al cargar solicitudes: ${error.message}` });
  } else if (data) {
    setSolicitudes(data as unknown as SolicitudPanel[]);
  }
  setLoading(false);
}, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      fetchSolicitudes();

      // Suscripción Realtime (HU-08)
      const channel = supabase
        .channel("panel-transportista-realtime")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "solicitudes",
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

  const handleAceptarSolicitud = async (sol: SolicitudPanel) => {
    if (acceptingId) return;
    setFeedback(null);

    const garantiaRequerida = Math.round(Number(sol.precio_total) * 0.25 * 100) / 100;
    const saldoActual = user?.saldoDisponible ?? 0;

    if (saldoActual < garantiaRequerida) {
      setFeedback({
        tipo: "error",
        texto: `Saldo insuficiente. Necesitas S/ ${garantiaRequerida.toFixed(2)} para cubrir el 25% de garantía.`,
      });
      return;
    }

    setAcceptingId(sol.id);
    try {
      const { error } = await supabase.rpc("aceptar_solicitud_transportista", {
        p_solicitud_id: sol.id,
      });

      if (error) throw error;

      await Promise.all([refreshProfile(), fetchSolicitudes()]);
      setFeedback({
        tipo: "ok",
        texto: `¡Servicio aceptado! Se retuvieron S/ ${garantiaRequerida.toFixed(2)} de garantía y se desbloquearon los datos del cliente.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo aceptar la solicitud.";
      setFeedback({ tipo: "error", texto: msg });
      await fetchSolicitudes();
    } finally {
      setAcceptingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-slate-600 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Conectando al panel de solicitudes en vivo...</span>
      </div>
    );
  }

  if (!user || user.role !== "transportista") {
    return (
      <div className="max-w-md mx-auto my-16 p-6 bg-white rounded-2xl border border-slate-200 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Acceso exclusivo para Transportistas</h2>
        <p className="text-xs text-slate-500">
          Inicia sesión con una cuenta de transportista habilitada para ver y aceptar traslados.
        </p>
        <Link
          href="/login"
          className="inline-block px-5 py-2.5 bg-[#0F2449] text-white text-xs font-bold rounded-xl"
        >
          Iniciar Sesión
        </Link>
      </div>
    );
  }

  const pendientes = solicitudes.filter((s) => s.estado === "Pendiente");
  const misAsignados = solicitudes.filter(
    (s) => s.estado === "Asignado" && s.transportista_id === user.id
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>Tiempo Real Activo • Release 2 (HU-08)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0F2449]">
            Panel de Solicitudes de Transporte
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Acepta traslados compatibles con tu vehículo autorizando el 25% de garantía virtual.
          </p>
        </div>

        <Link
          href="/wallet"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition"
        >
          <Wallet className="w-4 h-4 text-emerald-600" />
          <span>Disponible: S/ {(user.saldoDisponible ?? 0).toFixed(2)}</span>
        </Link>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            feedback.tipo === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.tipo === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.texto}</span>
          </div>

          {feedback.tipo === "error" && feedback.texto.includes("Saldo insuficiente") && (
            <Link
              href="/wallet"
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold text-xs shrink-0 hover:bg-red-700"
            >
              Recargar Billetera →
            </Link>
          )}
        </div>
      )}

      {/* Sección 1: Mis Servicios Asignados (Cruce de datos de contacto del cliente) */}
      {misAsignados.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-base font-black text-[#0F2449] flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>Mis Servicios Asignados ({misAsignados.length})</span>
          </h2>

          <div className="grid grid-cols-1 gap-4">
            {misAsignados.map((sol) => {
              const efectivoACobrar = Number(sol.precio_total) - Number(sol.deposito_cliente);

              return (
                <div
                  key={sol.id}
                  className="bg-white rounded-2xl border-2 border-emerald-500/40 p-5 sm:p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                      Asignado • Garantía retenida: S/ {Number(sol.garantia_transportista).toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-slate-600">
                      {sol.fecha_servicio} • {sol.hora_salida.slice(0, 5)}
                    </span>
                  </div>

                  {/* Tarjeta de Contacto del Cliente desbloqueada (HU-08) */}
                  <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 block">
                        Datos de Contacto del Cliente (Desbloqueados)
                      </span>
                      <p className="text-sm font-black text-[#0F2449] flex items-center gap-1.5">
                        <User className="w-4 h-4 text-blue-600" />
                        <span>{sol.cliente?.full_name || "Cliente CarGoo"}</span>
                      </p>
                      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Teléfono: {sol.cliente?.phone || "No registrado"}</span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">
                        Cobro en efectivo en destino (85%)
                      </span>
                      <span className="text-xl font-black text-emerald-700">
                        S/ {efectivoACobrar.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                    <p>
                      <strong>Origen:</strong> {sol.origen_texto}
                    </p>
                    <p>
                      <strong>Destino:</strong> {sol.destino_texto}
                    </p>
                    <p>
                      <strong>Carga:</strong> "{sol.descripcion_carga}" (
                      {sol.requiere_ayudantes ? "Con ayudante" : "Sin ayudantes"})
                    </p>
                    <p>
                      <strong>Distancia:</strong> {sol.distancia_km} km •{" "}
                      <strong>Tarifa Total:</strong> S/ {Number(sol.precio_total).toFixed(2)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sección 2: Solicitudes Disponibles en Tiempo Real */}
      <div className="space-y-4">
        <h2 className="text-base font-black text-[#0F2449] flex items-center gap-2">
          <Clock className="w-5 h-5 text-orange-500" />
          <span>Solicitudes Disponibles ({pendientes.length})</span>
        </h2>

        {pendientes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <Truck className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              No hay solicitudes pendientes para tu vehículo en este momento
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Mantén esta ventana abierta: cuando un cliente confirme un traslado compatible con tu unidad, aparecerá aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendientes.map((sol) => {
              const vehiculo =
                VEHICLE_CONFIGS[sol.categoria_vehiculo] || VEHICLE_CONFIGS.camioneta;
              const garantia25 = Math.round(Number(sol.precio_total) * 0.25 * 100) / 100;
              const efectivo85 = Number(sol.precio_total) - Number(sol.deposito_cliente);
              const puedeCostear = (user.saldoDisponible ?? 0) >= garantia25;

              return (
                <div
                  key={sol.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                        {vehiculo.name}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {sol.fecha_servicio} • {sol.hora_salida.slice(0, 5)}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-700">
                      <p className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Origen:</strong> {sol.origen_texto}
                        </span>
                      </p>
                      <p className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Destino:</strong> {sol.destino_texto}
                        </span>
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1">
                      <p className="text-slate-700">
                        <strong>Carga:</strong> "{sol.descripcion_carga}"
                      </p>
                      <p className="text-slate-500">
                        Distancia: <strong>{sol.distancia_km} km</strong> • Ayudantes:{" "}
                        <strong>{sol.requiere_ayudantes ? "Sí (1)" : "No"}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="p-2 rounded-lg bg-slate-50">
                        <span className="text-[10px] text-slate-400 block font-bold">Total</span>
                        <span className="font-black text-[#0F2449]">
                          S/ {Number(sol.precio_total).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-emerald-50">
                        <span className="text-[10px] text-emerald-700 block font-bold">
                          Efectivo (85%)
                        </span>
                        <span className="font-black text-emerald-800">
                          S/ {efectivo85.toFixed(2)}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-amber-50">
                        <span className="text-[10px] text-amber-700 block font-bold">
                          Garantía (25%)
                        </span>
                        <span className="font-black text-amber-800">
                          S/ {garantia25.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAceptarSolicitud(sol)}
                      disabled={acceptingId === sol.id}
                      className={`w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer ${
                        puedeCostear
                          ? "bg-[#0F2449] hover:bg-[#1E3A8A] text-white shadow-sm"
                          : "bg-amber-100 text-amber-900 hover:bg-amber-200"
                      }`}
                    >
                      {acceptingId === sol.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Asignando servicio...</span>
                        </>
                      ) : puedeCostear ? (
                        <span>Aceptar Servicio (Retener S/ {garantia25.toFixed(2)})</span>
                      ) : (
                        <span>Saldo insuficiente (Requiere S/ {garantia25.toFixed(2)})</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}