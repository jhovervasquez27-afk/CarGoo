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
import CarrierAvailabilityToggle from "@/components/carrier/CarrierAvailabilityToggle";
import {
  CARGO_PHOTOS_BUCKET,
  getStoragePublicUrl,
} from "@/lib/photos/validation";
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
  Star,
  Receipt,
  Timer,
  Image as ImageIcon,
  X,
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
  operativo: boolean;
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
  const [activeTab, setActiveTab] = useState<"requests" | "services" | "history" | "profile">("requests");
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [clockTick, setClockTick] = useState(0);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const fetchSolicitudesYVehiculo = useCallback(async () => {
    if (!user) return;

    const [
      { data: vehicleRows },
      { data: solData, error: solError },
      { data: ratingRows },
    ] = await Promise.all([
      supabase
        .from("vehiculos")
        .select("categoria, placa, marca, modelo, capacidad_kg, operativo")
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
      setFeedback({ tipo: "error", texto: `Error al cargar solicitudes: ${solError.message}` });
    } else if (solData) {
      setSolicitudes(solData as unknown as SolicitudPanel[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      let active = true;

      const sweep = async () => {
        const { data } = await supabase.rpc("expirar_solicitudes_pendientes");
        if (!active) return;
        if (typeof data === "number" && data > 0) {
          void fetchSolicitudesYVehiculo();
        }
        setClockTick(Date.now());
      };

      Promise.resolve().then(async () => {
        if (!active) return;
        await sweep();
        if (!active) return;
        void fetchSolicitudesYVehiculo();
      });

      const timer = setInterval(sweep, 30000);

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
        clearInterval(timer);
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
        <span>Cargando solicitudes compatibles...</span>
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
          Inicia sesión con una cuenta de transportista para ver solicitudes compatibles.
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

  const unidadesOperativas = carrierVehicles.filter(
    (v) => v.operativo !== false
  );
  const allowedCategories = new Set(
    unidadesOperativas.map((v) => v.categoria)
  );
  const hasVehicles = carrierVehicles.length > 0;
  const hasOperativeVehicles = unidadesOperativas.length > 0;

  const pendientesCompatibles = hasOperativeVehicles
    ? solicitudes.filter((s) => {
        if (
          s.estado !== "Pendiente" ||
          !allowedCategories.has(s.categoria_vehiculo)
        ) {
          return false;
        }
        if (
          clockTick > 0 &&
          s.expira_at &&
          new Date(s.expira_at).getTime() <= clockTick
        ) {
          return false;
        }
        if (
          s.transportistas_permitidos &&
          s.transportistas_permitidos.length > 0 &&
          !s.transportistas_permitidos.includes(user.id)
        ) {
          return false;
        }
        return true;
      })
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

  const estadosHistorialTransportista: ServiceStatus[] = [
    "Completado",
    "Cancelado",
  ];

  const historialPorEstado = estadosHistorialTransportista
      .map((estado) => ({
        estado,
        solicitudes: historial
            .filter((sol) => sol.estado === estado)
            .sort(
                (a, b) =>
                    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            ),
      }))
      .filter((grupo) => grupo.solicitudes.length > 0);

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

  const categoriesLabel = unidadesOperativas
    .map((v) => VEHICLE_CONFIGS[v.categoria]?.name || v.categoria)
    .join(" · ");

  return (
    <RoleProfileBar
      user={user}
      headerActions={<CarrierAvailabilityToggle onFeedback={setFeedback} />}
      tabs={[
        {
          id: "requests",
          label: `Solicitudes (${pendientesCompatibles.length})`,
          icon: <ClipboardList className="w-5 h-5" />,
          active: activeTab === "requests",
          onClick: () => setActiveTab("requests"),
        },
        {
          id: "services",
          label: `Mis servicios (${misAsignados.length})`,
          icon: <Truck className="w-5 h-5" />,
          active: activeTab === "services",
          onClick: () => setActiveTab("services"),
        },
        {
          id: "history",
          label: `Historial (${historial.length})`,
          icon: <Clock className="w-5 h-5" />,
          active: activeTab === "history",
          onClick: () => setActiveTab("history"),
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
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] leading-tight text-zinc-900">
              {activeTab === "profile"
                  ? "Perfil"
                  : activeTab === "services"
                      ? "Mis servicios"
                      : activeTab === "history"
                          ? "Historial"
                          : "Solicitudes"}
            </h1>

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
                    Indica la categoría y placa de tu unidad para ver las solicitudes de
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

            {/* Aviso si no hay unidades operativas */}
            {hasVehicles && !hasOperativeVehicles && (
              <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-amber-400/20 text-amber-700 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-[16px] font-bold text-amber-900">
                      No tienes unidades operativas
                    </h3>
                    <p className="text-[13px] text-amber-800/80 mt-1 max-w-xl">
                      Todas tus unidades están marcadas como no operativas. Activa al
                      menos una desde “Mis vehículos” para recibir solicitudes.
                    </p>
                  </div>
                </div>
                <Link
                  href="/panel/transportista/vehiculo"
                  className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[13px] font-bold px-5 py-2.5 rounded-full transition shrink-0"
                >
                  <Truck className="w-4 h-4" />
                  <span>Gestionar unidades</span>
                </Link>
              </div>
            )}

            {/* Mis Servicios Activos */}
            {activeTab === "services" && (
                <div className="space-y-5">
                  <h2 className="text-[20px] font-bold text-zinc-900">
                    Mis servicios activos ({misAsignados.length})
                  </h2>

                  {misAsignados.length === 0 ? (
                      <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-14 text-center space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                          <Truck className="w-7 h-7" />
                        </div>
                        <h3 className="text-[20px] font-bold text-zinc-900">
                          No tienes servicios activos
                        </h3>
                        <p className="text-[15px] text-zinc-500 max-w-md mx-auto">
                          Cuando aceptes una solicitud, aparecerá aquí para que puedas gestionar el servicio.
                        </p>
                      </div>
                  ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {misAsignados.map((sol) => {
                    const efectivoACobrar =
                      Number(sol.precio_total) - Number(sol.deposito_cliente);
                    const fotoCargaUrl = getStoragePublicUrl(
                      CARGO_PHOTOS_BUCKET,
                      sol.foto_carga_path
                    );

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

                          {fotoCargaUrl && (
                            <button
                              type="button"
                              onClick={() => setPhotoPreview(fotoCargaUrl)}
                              className="mt-2 inline-flex items-center gap-2 p-1.5 pr-3 rounded-xl border border-zinc-200 bg-white hover:border-amber-300 transition cursor-pointer"
                              title="Ver foto de la carga"
                            >
                              <img
                                src={fotoCargaUrl}
                                alt="Fotografía de la carga"
                                className="w-12 h-10 rounded-lg object-cover"
                              />
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-600">
                                <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                                Foto de la carga
                              </span>
                            </button>
                          )}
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
                  )}
                </div>
            )}

            {/* solicitudes disponibles compatibles */}
            {activeTab === "requests" && hasVehicles && (
                <div className="space-y-5">
                  <h2 className="text-[20px] font-bold text-zinc-900">
                    Solicitudes disponibles ({pendientesCompatibles.length})
                  </h2>

                {pendientesCompatibles.length === 0 ? (
                  <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-14 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                      <Truck className="w-7 h-7" />
                    </div>
                    <h3 className="text-[20px] font-bold text-zinc-900">
                      No hay solicitudes compatibles en este momento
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
                      const expiraLabel = sol.expira_at
                        ? new Date(sol.expira_at).toLocaleTimeString("es-PE", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : null;
                      const expiraMin =
                        sol.expira_at && clockTick > 0
                          ? Math.max(
                              Math.ceil(
                                (new Date(sol.expira_at).getTime() - clockTick) /
                                  60000
                              ),
                              0
                            )
                          : null;
                      const fotoCargaUrl = getStoragePublicUrl(
                        CARGO_PHOTOS_BUCKET,
                        sol.foto_carga_path
                      );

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

                            {fotoCargaUrl && (
                              <button
                                type="button"
                                onClick={() => setPhotoPreview(fotoCargaUrl)}
                                className="relative block w-full aspect-[16/9] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-100 group cursor-pointer"
                                title="Ver foto de la carga"
                              >
                                <img
                                  src={fotoCargaUrl}
                                  alt="Fotografía de la carga"
                                  className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                                />
                                <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#171717]/85 text-white text-[10px] font-bold uppercase tracking-wider">
                                  <ImageIcon className="w-3 h-3 text-amber-400" />
                                  Foto de la carga
                                </span>
                              </button>
                            )}

                            <h3 className="text-[20px] font-bold text-zinc-900">
                              &ldquo;{sol.descripcion_carga}&rdquo;
                            </h3>

                            {expiraLabel && (
                              <p className="text-[12px] font-bold text-blue-700 flex items-center gap-1.5">
                                <Timer className="w-3.5 h-3.5" />
                                Acepta antes de las {expiraLabel}
                                {expiraMin !== null
                                  ? ` (${expiraMin} min restantes)`
                                  : ""}
                              </p>
                            )}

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
            {activeTab === "history" && (
                <div className="space-y-6">
                  <h2 className="text-[20px] font-bold text-zinc-900">
                    Historial de servicios ({historial.length})
                  </h2>

                  {historial.length === 0 ? (
                      <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-14 text-center space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                          <Clock className="w-7 h-7" />
                        </div>
                        <h3 className="text-[20px] font-bold text-zinc-900">
                          Aún no tienes historial
                        </h3>
                        <p className="text-[15px] text-zinc-500 max-w-md mx-auto">
                          Tus servicios completados o cancelados aparecerán aquí, ordenados del más reciente al más antiguo.
                        </p>
                      </div>
                  ) : (
                      <div className="space-y-8">
                        {historialPorEstado.map((grupo) => (
                            <section key={grupo.estado} className="space-y-3">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <ServiceStatusBadge estado={grupo.estado} />
                                  <span className="text-[13px] font-bold text-zinc-500">
                              {grupo.solicitudes.length} servicio
                                    {grupo.solicitudes.length === 1 ? "" : "s"}
                            </span>
                                </div>

                                <span className="text-[12px] font-semibold text-zinc-400">
                            Más reciente primero
                          </span>
                              </div>

                              <div className="overflow-x-auto pb-3 -mx-5 sm:-mx-8 lg:-mx-10 px-5 sm:px-8 lg:px-10">
                                <div className="flex gap-5 min-w-max">
                                  {grupo.solicitudes.map((sol) => {
                                    const rating = ratingsBySolicitud[sol.id];
                                    const completadoEl = formatDate(sol.completado_at);
                                    const canceladoEl = formatDate(sol.cancelado_at);
                                    const canceladoPorMi = sol.cancelado_por === user.id;

                                    return (
                                        <div
                                            key={sol.id}
                                            className="w-[330px] sm:w-[390px] lg:w-[430px] bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-5 sm:p-6 space-y-4 shrink-0"
                                        >
                                          <div className="flex items-start justify-between gap-4">
                                            <div className="min-w-0 flex-1">
                                      <span className="inline-block max-w-full truncate text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-3 py-1 rounded-full">
                                        {VEHICLE_CONFIGS[sol.categoria_vehiculo]?.name ||
                                            sol.categoria_vehiculo}
                                      </span>
                                              <h3 className="text-[18px] font-bold text-zinc-900 mt-2.5 line-clamp-2 break-words min-h-[54px]">
                                                {sol.descripcion_carga}
                                              </h3>
                                            </div>

                                            <div className="shrink-0">
                                              <ServiceStatusBadge estado={sol.estado} />
                                            </div>
                                          </div>

                                          <div className="bg-[#f5f5f7]/80 rounded-2xl p-4 space-y-2 text-[14px] text-zinc-600">
                                            <p className="flex items-start gap-2">
                                              <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                              <span className="line-clamp-2 break-words">
                                        {sol.origen_texto} → {sol.destino_texto}
                                      </span>
                                            </p>

                                            <p className="flex items-center gap-2">
                                              <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
                                              <span>
                                        {sol.fecha_servicio} · {sol.hora_salida.slice(0, 5)}
                                      </span>
                                            </p>

                                            <p>
                                              Distancia:{" "}
                                              <strong className="text-zinc-900">
                                                {sol.distancia_km} km
                                              </strong>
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
                                                        canceladoPorMi ? "bg-red-50" : "bg-emerald-50"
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
                                              ? "Penalidad aplicada"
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
                                              <p className="text-[12px] text-zinc-500 line-clamp-2 break-words">
                                                <strong className="text-zinc-700">Motivo:</strong>{" "}
                                                {sol.motivo_cancelacion}
                                              </p>
                                          )}

                                          {sol.estado === "Completado" && (
                                              <div className="pt-3 border-t border-zinc-100">
                                                {rating ? (
                                                    <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200">
                                                      <Star className="w-4 h-4 fill-amber-400 text-amber-400 mt-0.5 shrink-0" />
                                                      <div className="space-y-1 min-w-0">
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
                                                            <p className="text-[12px] text-amber-900/80 line-clamp-2 break-words">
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
                            </section>
                        ))}
                      </div>
                  )}
                </div>
            )}
          </div>
        )}

        {photoPreview && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setPhotoPreview(null)}
          >
            <div
              className="relative max-w-4xl w-full flex flex-col items-center"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPhotoPreview(null)}
                aria-label="Cerrar visor"
                className="absolute -top-12 right-0 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={photoPreview}
                alt="Fotografía de la carga"
                className="max-h-[80vh] w-auto object-contain rounded-2xl"
              />
            </div>
          </div>
        )}
      </div>
    </RoleProfileBar>
  );
}
