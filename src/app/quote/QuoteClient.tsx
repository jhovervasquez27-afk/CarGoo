"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useQuote } from "@/context/QuoteContext";
import { supabase } from "@/lib/supabase/client";
import CargoConfigurationForm from "@/components/cargo/CargoConfigurationForm";
import RouteSelectionStep from "@/components/map/RouteSelectionStep";
import QuoteSummaryStep from "@/components/quote/QuoteSummaryStep";
import PublicQuoteLanding from "@/components/quote/PublicQuoteLanding";
import RoleProfileBar from "@/components/ui/RoleProfileBar";
import ProfileEditorForm from "@/components/profile/ProfileEditorForm";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import {
  ServiceFeedback,
  ServiceLifecycleFields,
  ServiceRating,
  ServiceStatus,
} from "@/types/service";
import ClientServiceActions from "@/components/services/ClientServiceActions";
import ServiceStatusBadge from "@/components/services/ServiceStatusBadge";
import AssignedVehicleCard from "@/components/services/AssignedVehicleCard";
import {
  Package,
  CheckCircle2,
  ShieldAlert,
  Clock,
  MapPin,
  Loader2,
  Plus,
  Calculator,
  UserCog,
  AlertCircle,
  X,
  Timer,
} from "lucide-react";

interface SolicitudCliente extends ServiceLifecycleFields {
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
  garantia_transportista: number;
  estado: ServiceStatus;
  created_at: string;
}

export default function QuoteClient() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { draft, setStep } = useQuote();

  const [activeTab, setActiveTab] = useState<"new" | "history" | "profile">("new");
  const [solicitudes, setSolicitudes] = useState<SolicitudCliente[]>([]);
  const [ratings, setRatings] = useState<Record<string, ServiceRating>>({});
  const [feedback, setFeedback] = useState<ServiceFeedback | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/login?redirect=/panel/cliente");
      } else if (user.role === "transportista") {
        router.replace("/carrier/requests");
      }
    }
  }, [user, authLoading, router]);

  const fetchHistory = useCallback(async () => {
    if (!user || user.role !== "cliente") return;
    const { data, error } = await supabase
      .from("solicitudes")
      .select("*")
      .eq("cliente_id", user.id)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setSolicitudes(data as SolicitudCliente[]);
    }
    setHistoryLoading(false);
  }, [user]);

  const fetchRatings = useCallback(async () => {
    if (!user || user.role !== "cliente") return;
    const { data, error } = await supabase
      .from("calificaciones")
      .select("id, solicitud_id, estrellas, comentario, created_at")
      .eq("cliente_id", user.id);

    if (!error && data) {
      const map: Record<string, ServiceRating> = {};
      (data as ServiceRating[]).forEach((rating) => {
        map[rating.solicitud_id] = rating;
      });
      setRatings(map);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && user && user.role === "cliente") {
      Promise.resolve().then(async () => {
        await supabase.rpc("expirar_solicitudes_pendientes");
        void fetchHistory();
        void fetchRatings();
      });

      const interval = setInterval(async () => {
        const { data } = await supabase.rpc("expirar_solicitudes_pendientes");
        if (typeof data === "number" && data > 0) {
          void fetchHistory();
        }
      }, 30000);

      const channel = supabase
        .channel(`cliente-quote-history-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "solicitudes",
            filter: `cliente_id=eq.${user.id}`,
          },
          () => {
            void fetchHistory();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "calificaciones",
            filter: `cliente_id=eq.${user.id}`,
          },
          () => {
            void fetchRatings();
          }
        )
        .subscribe();

      return () => {
        clearInterval(interval);
        supabase.removeChannel(channel);
      };
    }
  }, [authLoading, user, fetchHistory, fetchRatings]);

  if (authLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-24 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#171717] mx-auto mb-3" />
        <p className="text-[16px] text-zinc-500">Cargando panel...</p>
      </div>
    );
  }

  if (!user) {
    return <PublicQuoteLanding />;
  }

  if (user.role === "transportista") {
    return (
      <div className="max-w-md mx-auto px-6 py-24 text-center">
        <div className="w-12 h-12 rounded-full bg-[#171717] text-white flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <p className="text-[16px] font-bold text-[#171717]">
          Redirigiendo a tu panel de transportista...
        </p>
      </div>
    );
  }

  const handleChanged = async () => {
    await Promise.all([fetchHistory(), fetchRatings()]);
  };

  const currentStep = draft.currentStep || 1;
  const vehicleConfig =
    VEHICLE_CONFIGS[draft.vehicleCategory] || VEHICLE_CONFIGS.camioneta;

  const isWeightIncompatible =
      draft.approxWeightKg !== null &&
      draft.approxWeightKg !== undefined &&
      draft.approxWeightKg > vehicleConfig.maxCapacityKg;

  const estadosHistorial: ServiceStatus[] = [
    "Pendiente",
    "Asignado",
    "EnCurso",
    "Completado",
    "Cancelado",
  ];

  const solicitudesPorEstado = estadosHistorial
      .map((estado) => ({
        estado,
        solicitudes: solicitudes
            .filter((sol) => sol.estado === estado)
            .sort(
                (a, b) =>
                    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            ),
      }))
      .filter((grupo) => grupo.solicitudes.length > 0);

  return (
    <RoleProfileBar
      user={user}
      tabs={[
        {
          id: "new",
          label: "Nueva cotización",
          icon: <Calculator className="w-5 h-5" />,
          active: activeTab === "new",
          onClick: () => setActiveTab("new"),
        },
        {
          id: "history",
          label: `Historial (${solicitudes.length})`,
          icon: <Clock className="w-5 h-5" />,
          active: activeTab === "history",
          onClick: () => setActiveTab("history"),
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
        {/* Encabezado + Botón rápido */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.02em] leading-tight text-zinc-900">
            {activeTab === "profile"
              ? "Perfil"
              : activeTab === "history"
              ? "Historial"
              : "Nueva cotización"}
          </h1>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            {activeTab !== "new" ? (
              <button
                type="button"
                onClick={() => setActiveTab("new")}
                className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[14px] font-bold px-5 py-3 rounded-full shadow-md shadow-black/10 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva cotización</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className="inline-flex items-center gap-2 bg-white hover:bg-zinc-900 hover:text-white text-zinc-800 border border-black/10 text-[14px] font-semibold px-5 py-3 rounded-full shadow-sm transition-all cursor-pointer"
              >
                <Clock className="w-4 h-4" />
                <span>Ver historial ({solicitudes.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Contenido principal según pestaña */}
        {activeTab === "profile" ? (
          <div className="animate-fade-up">
            <ProfileEditorForm />
          </div>
        ) : activeTab === "history" ? (
          <div className="space-y-6 animate-fade-up">
            {feedback && (
              <div
                className={`p-4 rounded-2xl border text-[14px] font-semibold flex items-start justify-between gap-3 shadow-sm ${
                  feedback.tipo === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {feedback.tipo === "ok" ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                  )}
                  <span>{feedback.texto}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label="Cerrar mensaje"
                  className="shrink-0 w-7 h-7 rounded-full hover:bg-black/5 flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {historyLoading ? (
              <div className="bg-white rounded-3xl p-16 text-center text-zinc-500 flex items-center justify-center gap-2 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                <Loader2 className="w-5 h-5 animate-spin text-zinc-900" />
                <span>Cargando historial...</span>
              </div>
            ) : solicitudes.length === 0 ? (
              <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                  <Package className="w-7 h-7" />
                </div>
                <h2 className="text-[22px] font-bold text-zinc-900">
                  Aún no tienes cotizaciones registradas
                </h2>
                <p className="text-[16px] text-zinc-500 max-w-md mx-auto">
                  Crea tu primera cotización para verla aquí y hacer seguimiento en tiempo
                  real.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("new")}
                  className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[15px] font-bold px-6 py-3 rounded-full transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Cotizar mi primer traslado</span>
                </button>
              </div>
            ) : (
                <div className="space-y-8">
                  {solicitudesPorEstado.map((grupo) => (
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
                              const veh = VEHICLE_CONFIGS[sol.categoria_vehiculo];

                              return (
                                  <div
                                      key={sol.id}
                                      className="w-[330px] sm:w-[390px] lg:w-[430px] bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_14px_40px_rgb(0,0,0,0.08)] p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 hover:-translate-y-1 shrink-0"
                                  >
                                    <div className="flex items-start justify-between gap-4">
                                      <div className="min-w-0 flex-1">
                                      <span className="inline-block max-w-full truncate text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-3 py-1 rounded-full">
                                        {veh?.name || sol.categoria_vehiculo}
                                      </span>
                                        <h3 className="text-[19px] font-bold text-zinc-900 mt-2.5 line-clamp-2 break-words min-h-[56px]">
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
                                        {sol.origen_texto} → {sol.destino_texto}{" "}
                                          ({sol.distancia_km} km)
                                      </span>
                                      </p>
                                      <p className="flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
                                        <span>
                                        {sol.fecha_servicio} · {sol.hora_salida}
                                      </span>
                                      </p>
                                      {sol.estado === "Pendiente" && sol.expira_at && (
                                          <p className="flex items-center gap-2 text-blue-700 font-semibold">
                                            <Timer className="w-4 h-4 shrink-0" />
                                            <span>
                                          Esperando aceptación hasta las{" "}
                                              {new Date(sol.expira_at).toLocaleTimeString(
                                                  "es-PE",
                                                  {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                  }
                                              )}
                                        </span>
                                          </p>
                                      )}
                                    </div>

                                    <div className="flex items-center justify-between pt-2">
                                    <span className="text-[14px] text-zinc-500 font-medium">
                                      Garantía: S/{" "}
                                      {Number(sol.deposito_cliente).toFixed(2)}
                                    </span>
                                      <span className="text-[22px] font-bold text-zinc-900">
                                      S/ {Number(sol.precio_total).toFixed(2)}
                                    </span>
                                    </div>

                                    {(sol.estado === "Asignado" ||
                                        sol.estado === "EnCurso" ||
                                        sol.estado === "Completado") && (
                                        <AssignedVehicleCard solicitudId={sol.id} />
                                    )}

                                    <ClientServiceActions
                                        solicitud={sol}
                                        rating={ratings[sol.id]}
                                        onChanged={handleChanged}
                                        onFeedback={setFeedback}
                                        className="pt-3 border-t border-black/[0.05]"
                                    />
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
        ) : (
            <div className="space-y-6 animate-fade-up">
              {/* Barra de progreso redondeada y espaciosa */}
              <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-4 sm:p-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div
                      onClick={() => setStep(1)}
                      className={`p-3.5 rounded-2xl flex items-center gap-3.5 cursor-pointer transition-all ${
                          currentStep === 1
                              ? "bg-[#171717] text-white shadow-md"
                              : "bg-[#f5f5f7] text-zinc-700 hover:bg-zinc-200/70"
                      }`}
                  >
                    <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            currentStep === 1
                                ? "bg-amber-400 text-zinc-950"
                                : draft.isCargoConfigured
                                    ? "bg-emerald-500 text-white"
                                    : "bg-white text-zinc-700"
                        }`}
                    >
                      {draft.isCargoConfigured && currentStep !== 1 ? (
                          <CheckCircle2 className="w-5 h-5" />
                      ) : (
                          "1"
                      )}
                    </div>
                    <div className="min-w-0">
                    <span
                        className={`text-[11px] uppercase font-bold block tracking-wider ${
                            currentStep === 1 ? "text-amber-400" : "text-zinc-400"
                        }`}
                    >
                      Paso 1
                    </span>
                      <p className="text-[14px] font-bold truncate">
                        Configuración de Carga
                      </p>
                    </div>
                  </div>

                  <div
                      onClick={() => {
                        if (draft.isCargoConfigured && !isWeightIncompatible) setStep(2);
                      }}
                      className={`p-3.5 rounded-2xl flex items-center gap-3.5 transition-all ${
                          currentStep === 2
                              ? "bg-[#171717] text-white shadow-md cursor-pointer"
                              : draft.isCargoConfigured && !isWeightIncompatible
                                  ? "bg-[#f5f5f7] text-zinc-700 hover:bg-zinc-200/70 cursor-pointer"
                                  : "bg-[#f5f5f7]/60 text-zinc-400 opacity-60 cursor-not-allowed"
                      }`}
                  >
                    <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            currentStep === 2
                                ? "bg-amber-400 text-zinc-950"
                                : draft.isRouteConfigured && !isWeightIncompatible
                                    ? "bg-emerald-500 text-white"
                                    : "bg-white text-zinc-700"
                        }`}
                    >
                      {draft.isRouteConfigured &&
                      currentStep !== 2 &&
                      !isWeightIncompatible ? (
                          <CheckCircle2 className="w-5 h-5" />
                      ) : (
                          "2"
                      )}
                    </div>
                    <div className="min-w-0">
                    <span
                        className={`text-[11px] uppercase font-bold block tracking-wider ${
                            currentStep === 2 ? "text-amber-400" : "text-zinc-400"
                        }`}
                    >
                      Paso 2
                    </span>
                      <p className="text-[14px] font-bold truncate">
                        Origen y Destino
                      </p>
                    </div>
                  </div>

                  <div
                      onClick={() => {
                        if (draft.isRouteConfigured && !isWeightIncompatible) setStep(3);
                      }}
                      className={`p-3.5 rounded-2xl flex items-center gap-3.5 transition-all ${
                          currentStep === 3
                              ? "bg-[#171717] text-white shadow-md cursor-pointer"
                              : draft.isRouteConfigured && !isWeightIncompatible
                                  ? "bg-[#f5f5f7] text-zinc-700 hover:bg-zinc-200/70 cursor-pointer"
                                  : "bg-[#f5f5f7]/60 text-zinc-400 opacity-60 cursor-not-allowed"
                      }`}
                  >
                    <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            currentStep === 3
                                ? "bg-amber-400 text-zinc-950"
                                : "bg-white text-zinc-700"
                        }`}
                    >
                      3
                    </div>
                    <div className="min-w-0">
                    <span
                        className={`text-[11px] uppercase font-bold block tracking-wider ${
                            currentStep === 3 ? "text-amber-400" : "text-zinc-400"
                        }`}
                    >
                      Paso 3
                    </span>
                      <p className="text-[14px] font-bold truncate">
                        Cotización Automática
                      </p>
                    </div>
                  </div>
                </div>
              </div>

            {/* Contenedor amplio y con aire para el formulario activo */}
            <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-5 sm:p-8">
              {currentStep === 1 && <CargoConfigurationForm />}

              {currentStep === 2 && (
                <div className="space-y-6">
                  <RouteSelectionStep />
                </div>
              )}

              {currentStep === 3 && <QuoteSummaryStep />}
            </div>
          </div>
        )}
      </div>
    </RoleProfileBar>
  );
}
