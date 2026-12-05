"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import {
  ServiceLifecycleFields,
  ServiceRating,
  ServiceStatus,
} from "@/types/service";
import RoleProfileBar from "@/components/ui/RoleProfileBar";
import ProfileEditorForm from "@/components/profile/ProfileEditorForm";
import CarrierServiceActions from "@/components/services/CarrierServiceActions";
import ServiceStatusBadge from "@/components/services/ServiceStatusBadge";
import StarRating from "@/components/services/StarRating";
import {
  Truck,
  MapPin,
  Clock,
  CheckCircle2,
  Phone,
  User,
  AlertCircle,
  Loader2,
  ArrowRight,
  ClipboardList,
  UserCog,
  Wallet,
  TrendingUp,
  Star,
  Receipt,
} from "lucide-react";

interface SolicitudPanel extends ServiceLifecycleFields {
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
  estado: ServiceStatus;
  created_at: string;
  cliente?: {
    full_name: string;
    phone: string | null;
    email: string;
  };
}

interface CarrierVehicleProfile {
  categoria: VehicleCategory;
  placa: string;
  marca: string;
  modelo: string;
  capacidad_kg: number;
}

function money(value: number) {
  return `S/ ${Number(value || 0).toFixed(2)}`;
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function CarrierRequestsPage() {
  const { user, isLoading: authLoading, refreshProfile } = useAuth();
  const [solicitudes, setSolicitudes] = useState<SolicitudPanel[]>([]);
  const [carrierVehicles, setCarrierVehicles] = useState<CarrierVehicleProfile[]>([]);
  const [ratings, setRatings] = useState<ServiceRating[]>([]);
  const [activeTab, setActiveTab] = useState<"requests" | "profile">("requests");
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const fetchSolicitudesYVehiculo = useCallback(async () => {
    if (!user) return;

    const [
      { data: vehicleRows },
      { data: solData, error: solError },
      { data: ratingRows },
    ] = await Promise.all([
      supabase
        .from("vehiculos")
        .select("categoria, placa, marca, modelo, capacidad_kg")
        .eq("transportista_id", user.id),
      supabase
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
        .in("estado", [
          "Pendiente",
          "Asignado",
          "EnCurso",
          "Completado",
          "Cancelado",
        ])
        .order("created_at", { ascending: false }),
      supabase
        .from("calificaciones")
        .select("id, solicitud_id, estrellas, comentario, created_at")
        .eq("transportista_id", user.id),
    ]);

    setCarrierVehicles((vehicleRows as CarrierVehicleProfile[]) || []);
    setRatings((ratingRows as ServiceRating[]) || []);

    if (solError) {
      setFeedback({ tipo: "error", texto: `Error al cargar cotizaciones: ${solError.message}` });
    } else if (solData) {
      setSolicitudes(solData as unknown as SolicitudPanel[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      let active = true;
      Promise.resolve().then(() => {
        if (active) void fetchSolicitudesYVehiculo();
      });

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
            void fetchSolicitudesYVehiculo();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "calificaciones",
          },
          () => {
            void fetchSolicitudesYVehiculo();
          }
        )
        .subscribe();

      return () => {
        active = false;
        supabase.removeChannel(channel);
      };
    } else if (!authLoading && !user) {
      Promise.resolve().then(() => setLoading(false));
    }
  }, [authLoading, user, fetchSolicitudesYVehiculo]);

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

      await Promise.all([refreshProfile(), fetchSolicitudesYVehiculo()]);
      setFeedback({
        tipo: "ok",
        texto: `Servicio aceptado. Se retuvieron S/ ${garantiaRequerida.toFixed(2)} de garantía y se desbloquearon los datos del cliente.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo aceptar la solicitud.";
      setFeedback({ tipo: "error", texto: msg });
      await fetchSolicitudesYVehiculo();
    } finally {
      setAcceptingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-zinc-500 text-[16px]">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-900" />
        <span>Cargando cotizaciones compatibles...</span>
      </div>
    );
  }

  if (!user || user.role !== "transportista") {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl shadow-lg border border-black/5 text-center space-y-4">
        <h2 className="text-[22px] font-bold text-zinc-900">
          Acceso exclusivo para Transportistas
        </h2>
        <p className="text-[16px] text-zinc-500">
          Inicia sesión con una cuenta de transportista para ver cotizaciones compatibles.
        </p>
        <Link
          href="/login?redirect=/carrier/requests"
          className="inline-block px-6 py-3 bg-[#171717] text-white text-[15px] font-bold rounded-full"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  const allowedCategories = new Set(carrierVehicles.map((v) => v.categoria));
  const hasVehicles = carrierVehicles.length > 0;

  const pendientesCompatibles = hasVehicles
    ? solicitudes.filter(
        (s) => s.estado === "Pendiente" && allowedCategories.has(s.categoria_vehiculo)
      )
    : [];

  const misAsignados = solicitudes.filter(
    (s) =>
      (s.estado === "Asignado" || s.estado === "EnCurso") &&
      s.transportista_id === user.id
  );

  const historial = solicitudes.filter(
    (s) =>
      (s.estado === "Completado" || s.estado === "Cancelado") &&
      s.transportista_id === user.id
  );

  const ratingsBySolicitud = ratings.reduce<Record<string, ServiceRating>>(
    (acc, rating) => {
      acc[rating.solicitud_id] = rating;
      return acc;
    },
    {}
  );

  const promedioCalificacion =
    ratings.length > 0
      ? ratings.reduce((sum, rating) => sum + Number(rating.estrellas), 0) /
        ratings.length
      : null;

  const categoriesLabel = carrierVehicles
    .map((v) => VEHICLE_CONFIGS[v.categoria]?.name || v.categoria)
    .join(" · ");

  return (
    <RoleProfileBar
      user={user}
      tabs={[
        {
          id: "requests",
          label: `Cotizaciones (${pendientesCompatibles.length})`,
          icon: <ClipboardList className="w-5 h-5" />,
          active: activeTab === "requests",
          onClick: () => setActiveTab("requests"),
        },
        {
          id: "vehicle",
          label: "Mis vehículos",
          icon: <Truck className="w-5 h-5" />,
          href: "/panel/transportista/vehiculo",
          active: false,
        },
        {
          id: "profile",
          label: "Editar perfil",
          icon: <UserCog className="w-5 h-5" />,
          active: activeTab === "profile",
          onClick: () => setActiveTab("profile"),
        },
      ]}
    >
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
        {/* Encabezado */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full mb-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
              </span>
              <span>Tiempo real</span>
            </div>
            <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.02em] leading-tight text-zinc-900">
              {activeTab === "profile"
                ? "Configuración de Perfil"
                : "Panel de Transportista"}
            </h1>
            <p className="text-[15px] text-zinc-500 mt-1">
              {activeTab === "profile"
                ? "Actualiza tu fotografía, datos personales y contraseña."
                : hasVehicles
                ? `Mostrando cotizaciones compatibles con tus unidades: ${categoriesLabel}.`
                : "Registra tu vehículo propio para comenzar a recibir cotizaciones compatibles."}
            </p>

            {activeTab !== "profile" && promedioCalificacion !== null && (
              <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-[13px] font-bold text-amber-800">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>{promedioCalificacion.toFixed(1)} / 5</span>
                <span className="font-medium text-amber-700/80">
                  · {ratings.length}{" "}
                  {ratings.length === 1 ? "calificación" : "calificaciones"}
                </span>
              </div>
            )}
          </div>

          <Link
            href="/panel/transportista/vehiculo"
            className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[14px] font-bold px-5 py-3 rounded-full shadow-md shadow-black/10 transition-all self-start sm:self-auto"
          >
            <Truck className="w-4 h-4" />
            <span>Gestionar vehículos ({carrierVehicles.length})</span>
          </Link>
        </div>

        {activeTab === "profile" ? (
          <div className="animate-fade-up">
            <ProfileEditorForm />
          </div>
        ) : (
          <div className="space-y-8 animate-fade-up">
            {/* Fila de 4 KPIs estilo Quantro */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {/* KPI 1 — Card Oscura */}
              <Link
                href="/wallet"
                className="bg-[#171717] text-white rounded-3xl p-6 shadow-xl shadow-black/10 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full">
                    Billetera
                  </span>
                </div>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-zinc-400 font-medium">
                      Saldo disponible
                    </p>
                    <p className="text-[28px] font-bold tracking-tight mt-0.5">
                      S/ {(user.saldoDisponible ?? 0).toFixed(2)}
                    </p>
                  </div>
                  <svg className="w-16 h-9 text-amber-400 shrink-0" viewBox="0 0 64 36" fill="none">
                    <path
                      d="M2 28C10 28 14 16 22 18C30 20 34 8 42 12C50 16 54 4 62 6"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </Link>

              {/* KPI 2 — Unidades */}
              <Link
                href="/panel/transportista/vehiculo"
                className="bg-white/90 backdrop-blur-md rounded-3xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-zinc-500">Flota</span>
                </div>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-zinc-500 font-medium">
                      Mis vehículos
                    </p>
                    <p className="text-[28px] font-bold text-zinc-900 tracking-tight mt-0.5">
                      {carrierVehicles.length}
                    </p>
                  </div>
                  <svg className="w-16 h-9 text-orange-400 shrink-0" viewBox="0 0 64 36" fill="none">
                    <path
                      d="M2 24C12 22 18 28 28 18C38 8 46 20 62 10"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </Link>

              {/* KPI 3 — Compatibles */}
              <div className="bg-white/90 backdrop-blur-md rounded-3xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between transition-all duration-300 hover:-translate-y-1">
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <ClipboardList className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full">
                    En vivo
                  </span>
                </div>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-zinc-500 font-medium">
                      Compatibles ahora
                    </p>
                    <p className="text-[28px] font-bold text-zinc-900 tracking-tight mt-0.5">
                      {pendientesCompatibles.length}
                    </p>
                  </div>
                  <svg className="w-16 h-9 text-amber-400 shrink-0" viewBox="0 0 64 36" fill="none">
                    <path
                      d="M2 26C14 14 22 24 32 16C42 8 50 18 62 12"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* KPI 4 — Asignados */}
              <div className="bg-white/90 backdrop-blur-md rounded-3xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between transition-all duration-300 hover:-translate-y-1">
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                    Activos
                  </span>
                </div>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-zinc-500 font-medium">
                      Traslados activos
                    </p>
                    <p className="text-[28px] font-bold text-zinc-900 tracking-tight mt-0.5">
                      {misAsignados.length}
                    </p>
                  </div>
                  <svg className="w-16 h-9 text-emerald-500 shrink-0" viewBox="0 0 64 36" fill="none">
                    <path
                      d="M2 30C12 24 20 26 30 16C40 6 48 14 62 4"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {feedback && (
              <div
                className={`p-4 rounded-2xl border text-[14px] font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
                  feedback.tipo === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {feedback.tipo === "ok" ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                  )}
                  <span>{feedback.texto}</span>
                </div>

                {feedback.tipo === "error" && feedback.texto.includes("Saldo insuficiente") && (
                  <Link
                    href="/wallet"
                    className="px-4 py-2 rounded-full bg-[#171717] text-white font-bold text-xs shrink-0"
                  >
                    Recargar billetera
                  </Link>
                )}
              </div>
            )}

            {/* Aviso si falta registrar vehículo */}
            {!hasVehicles && (
              <div className="bg-gradient-to-r from-[#171717] via-[#221f1c] to-[#171717] text-white rounded-3xl p-8 sm:p-10 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <span className="inline-block text-xs font-bold uppercase tracking-wider text-amber-400">
                    Paso requerido
                  </span>
                  <h2 className="text-[26px] font-bold leading-tight">
                    Registra tu vehículo propio para empezar
                  </h2>
                  <p className="text-[16px] text-zinc-300">
                    Indica la categoría y placa de tu unidad para ver las cotizaciones de
                    clientes que coincidan con tu perfil.
                  </p>
                </div>
                <Link
                  href="/panel/transportista/vehiculo"
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-[15px] font-bold px-6 py-3.5 rounded-full shadow-lg shadow-orange-500/25 hover:scale-[1.02] transition shrink-0"
                >
                  <span>Registrar vehículo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}

            {/* Mis Servicios Activos */}
            {misAsignados.length > 0 && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-zinc-900">
                  Mis traslados activos ({misAsignados.length})
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {misAsignados.map((sol) => {
                    const efectivoACobrar =
                      Number(sol.precio_total) - Number(sol.deposito_cliente);

                    return (
                      <div
                        key={sol.id}
                        className={`bg-white/95 backdrop-blur-md rounded-3xl border shadow-[0_8px_30px_rgb(0,0,0,0.05)] p-6 sm:p-7 space-y-5 ${
                          sol.estado === "EnCurso"
                            ? "border-blue-200/80"
                            : "border-emerald-200/70"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <ServiceStatusBadge
                            estado={sol.estado}
                            label={`${sol.estado} · Garantía ${money(
                              Number(sol.garantia_transportista)
                            )}`}
                          />
                          <span className="text-xs font-semibold text-zinc-500">
                            {sol.fecha_servicio} · {sol.hora_salida.slice(0, 5)}
                          </span>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#171717] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                              Contacto del cliente
                            </span>
                            <p className="text-[16px] font-bold flex items-center gap-2">
                              <User className="w-4 h-4 text-amber-400" />
                              <span>{sol.cliente?.full_name || "Cliente CarGoo"}</span>
                            </p>
                            <p className="text-[14px] text-zinc-300 flex items-center gap-2">
                              <Phone className="w-4 h-4 text-emerald-400" />
                              <span>{sol.cliente?.phone || "No registrado"}</span>
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <span className="text-[11px] font-bold uppercase text-zinc-400 block">
                              Cobro efectivo (85%)
                            </span>
                            <span className="text-[24px] font-bold text-amber-400">
                              {money(efectivoACobrar)}
                            </span>
                          </div>
                        </div>

                        <div className="bg-[#f5f5f7] rounded-2xl p-4 space-y-1.5 text-[14px] text-zinc-600">
                          <p>
                            <strong className="text-zinc-900">Origen:</strong> {sol.origen_texto}
                          </p>
                          <p>
                            <strong className="text-zinc-900">Destino:</strong> {sol.destino_texto}
                          </p>
                          <p>
                            <strong className="text-zinc-900">Carga:</strong> &ldquo;
                            {sol.descripcion_carga}&rdquo; (
                            {sol.requiere_ayudantes ? "Con ayudante" : "Sin ayudantes"})
                          </p>
                          <p>
                            <strong className="text-zinc-900">Distancia:</strong>{" "}
                            {sol.distancia_km} km ·{" "}
                            <strong className="text-zinc-900">Total:</strong>{" "}
                            {money(Number(sol.precio_total))}
                          </p>
                        </div>

                        {sol.estado === "EnCurso" && (
                          <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-[13px] text-blue-800">
                            <Receipt className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>
                              Servicio en curso. Al entregar la carga y cobrar el
                              85% en efectivo, declara el servicio como completado
                              para recibir el depósito y liberar tu garantía.
                            </span>
                          </div>
                        )}

                        <CarrierServiceActions
                          solicitud={sol}
                          onChanged={fetchSolicitudesYVehiculo}
                          onFeedback={setFeedback}
                          className="pt-4 border-t border-zinc-100"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Cotizaciones disponibles compatibles */}
            {hasVehicles && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-zinc-900">
                  Disponibles para tus unidades ({pendientesCompatibles.length})
                </h2>

                {pendientesCompatibles.length === 0 ? (
                  <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-14 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                      <Truck className="w-7 h-7" />
                    </div>
                    <h3 className="text-[20px] font-bold text-zinc-900">
                      No hay cotizaciones compatibles en este momento
                    </h3>
                    <p className="text-[15px] text-zinc-500 max-w-md mx-auto">
                      Cuando un cliente publique un traslado compatible con tus vehículos ({categoriesLabel}), aparecerá aquí automáticamente.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {pendientesCompatibles.map((sol) => {
                      const vehiculo =
                        VEHICLE_CONFIGS[sol.categoria_vehiculo] || VEHICLE_CONFIGS.camioneta;
                      const garantia25 =
                        Math.round(Number(sol.precio_total) * 0.25 * 100) / 100;
                      const efectivo85 =
                        Number(sol.precio_total) - Number(sol.deposito_cliente);
                      const puedeCostear = (user.saldoDisponible ?? 0) >= garantia25;

                      return (
                        <div
                          key={sol.id}
                          className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_14px_40px_rgb(0,0,0,0.08)] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-300 hover:-translate-y-1"
                        >
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-3 py-1 rounded-full">
                                {vehiculo.name}
                              </span>
                              <span className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" />
                                {sol.fecha_servicio} · {sol.hora_salida.slice(0, 5)}
                              </span>
                            </div>

                            <h3 className="text-[20px] font-bold text-zinc-900">
                              &ldquo;{sol.descripcion_carga}&rdquo;
                            </h3>

                            <div className="bg-[#f5f5f7]/80 rounded-2xl p-4 space-y-2 text-[14px] text-zinc-600">
                              <p className="flex items-start gap-2">
                                <MapPin className="w-4 h-4 text-zinc-900 shrink-0 mt-0.5" />
                                <span>
                                  <strong className="text-zinc-900">Origen:</strong>{" "}
                                  {sol.origen_texto}
                                </span>
                              </p>
                              <p className="flex items-start gap-2">
                                <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                <span>
                                  <strong className="text-zinc-900">Destino:</strong>{" "}
                                  {sol.destino_texto}
                                </span>
                              </p>
                              <p>
                                Distancia: <strong className="text-zinc-900">{sol.distancia_km} km</strong>{" "}
                                · Ayudantes:{" "}
                                <strong className="text-zinc-900">
                                  {sol.requiere_ayudantes ? "Sí (1)" : "No"}
                                </strong>
                              </p>
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-3 text-center">
                              <div className="bg-[#f5f5f7] rounded-2xl p-3">
                                <span className="text-[11px] font-semibold text-zinc-500 block">
                                  Total
                                </span>
                                <span className="text-[16px] font-bold text-zinc-900">
                                  S/ {Number(sol.precio_total).toFixed(2)}
                                </span>
                              </div>
                              <div className="bg-emerald-50 rounded-2xl p-3">
                                <span className="text-[11px] font-semibold text-emerald-700 block">
                                  Efectivo (85%)
                                </span>
                                <span className="text-[16px] font-bold text-emerald-800">
                                  S/ {efectivo85.toFixed(2)}
                                </span>
                              </div>
                              <div className="bg-amber-50 rounded-2xl p-3">
                                <span className="text-[11px] font-semibold text-amber-700 block">
                                  Garantía (25%)
                                </span>
                                <span className="text-[16px] font-bold text-amber-800">
                                  S/ {garantia25.toFixed(2)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleAceptarSolicitud(sol)}
                              disabled={acceptingId === sol.id}
                              className={`w-full py-3.5 px-6 rounded-full font-bold text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                puedeCostear
                                  ? "bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white shadow-md shadow-black/10"
                                  : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                              }`}
                            >
                              {acceptingId === sol.id ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span>Asignando servicio...</span>
                                </>
                              ) : puedeCostear ? (
                                <span>Aceptar (Retener S/ {garantia25.toFixed(2)})</span>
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
            )}

            {/* Historial de servicios finalizados / cancelados */}
            {historial.length > 0 && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-zinc-900">
                  Historial de servicios ({historial.length})
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {historial.map((sol) => {
                    const rating = ratingsBySolicitud[sol.id];
                    const completadoEl = formatDate(sol.completado_at);
                    const canceladoEl = formatDate(sol.cancelado_at);
                    const canceladoPorMi = sol.cancelado_por === user.id;

                    return (
                      <div
                        key={sol.id}
                        className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <ServiceStatusBadge estado={sol.estado} />
                          <span className="text-xs font-semibold text-zinc-500">
                            {sol.fecha_servicio} · {sol.hora_salida.slice(0, 5)}
                          </span>
                        </div>

                        <div className="space-y-1 text-[14px] text-zinc-600">
                          <p className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 text-zinc-900 shrink-0 mt-0.5" />
                            <span>
                              {sol.origen_texto} → {sol.destino_texto}
                            </span>
                          </p>
                          <p>
                            <strong className="text-zinc-900">Carga:</strong>{" "}
                            &ldquo;{sol.descripcion_carga}&rdquo; ·{" "}
                            {sol.distancia_km} km
                          </p>
                        </div>

                        {sol.estado === "Completado" ? (
                          <div className="grid grid-cols-2 gap-3 text-center">
                            <div className="bg-emerald-50 rounded-2xl p-3">
                              <span className="text-[11px] font-semibold text-emerald-700 block">
                                Pago recibido
                              </span>
                              <span className="text-[15px] font-bold text-emerald-800">
                                {money(Number(sol.pago_transportista || 0))}
                              </span>
                            </div>
                            <div className="bg-amber-50 rounded-2xl p-3">
                              <span className="text-[11px] font-semibold text-amber-700 block">
                                Comisión plataforma
                              </span>
                              <span className="text-[15px] font-bold text-amber-800">
                                {money(Number(sol.comision_plataforma || 0))}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-3 text-center">
                            <div className="bg-zinc-100 rounded-2xl p-3">
                              <span className="text-[11px] font-semibold text-zinc-500 block">
                                Cancelado por
                              </span>
                              <span className="text-[14px] font-bold text-zinc-800">
                                {canceladoPorMi ? "Ti" : "El cliente"}
                              </span>
                            </div>
                            <div
                              className={`rounded-2xl p-3 ${
                                canceladoPorMi
                                  ? "bg-red-50"
                                  : "bg-emerald-50"
                              }`}
                            >
                              <span
                                className={`text-[11px] font-semibold block ${
                                  canceladoPorMi
                                    ? "text-red-700"
                                    : "text-emerald-700"
                                }`}
                              >
                                {canceladoPorMi
                                  ? "Penalidad aplicada (100%)"
                                  : "Compensación recibida"}
                              </span>
                              <span
                                className={`text-[15px] font-bold ${
                                  canceladoPorMi
                                    ? "text-red-800"
                                    : "text-emerald-800"
                                }`}
                              >
                                {money(
                                  canceladoPorMi
                                    ? Number(sol.garantia_transportista || 0)
                                    : Number(sol.compensacion || 0)
                                )}
                              </span>
                            </div>
                          </div>
                        )}

                        {sol.motivo_cancelacion && (
                          <p className="text-[12px] text-zinc-500">
                            <strong className="text-zinc-700">Motivo:</strong>{" "}
                            {sol.motivo_cancelacion}
                          </p>
                        )}

                        {sol.estado === "Completado" && (
                          <div className="pt-3 border-t border-zinc-100">
                            {rating ? (
                              <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200">
                                <Star className="w-4 h-4 fill-amber-400 text-amber-400 mt-0.5 shrink-0" />
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <StarRating
                                      value={rating.estrellas}
                                      readOnly
                                      size="sm"
                                    />
                                    <span className="text-[12px] font-bold text-amber-800">
                                      {rating.estrellas}/5
                                    </span>
                                  </div>
                                  {rating.comentario && (
                                    <p className="text-[12px] text-amber-900/80">
                                      &ldquo;{rating.comentario}&rdquo;
                                    </p>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <p className="flex items-center gap-1.5 text-[12px] text-zinc-500">
                                <Clock className="w-3.5 h-3.5" />
                                Esperando la calificación del cliente
                              </p>
                            )}
                          </div>
                        )}

                        <p className="text-[12px] text-zinc-400">
                          {sol.estado === "Completado" && completadoEl
                            ? `Completado el ${completadoEl}`
                            : sol.estado === "Cancelado" && canceladoEl
                            ? `Cancelado el ${canceladoEl}`
                            : null}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </RoleProfileBar>
  );
}
