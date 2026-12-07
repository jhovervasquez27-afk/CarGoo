"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";
import { VehicleCategory } from "@/types/vehicle";
import {
  ServiceFeedback,
  ServiceLifecycleFields,
  ServiceRating,
  ServiceStatus,
} from "@/types/service";
import RoleProfileBar from "@/components/ui/RoleProfileBar";
import ClientServiceActions from "@/components/services/ClientServiceActions";
import ServiceStatusBadge from "@/components/services/ServiceStatusBadge";
import AssignedVehicleCard from "@/components/services/AssignedVehicleCard";
import {
  CARGO_PHOTOS_BUCKET,
  getStoragePublicUrl,
} from "@/lib/photos/validation";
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
  AlertCircle,
  X,
  Timer,
  Image as ImageIcon,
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

export default function ClientRequestsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [solicitudes, setSolicitudes] = useState<SolicitudCliente[]>([]);
  const [ratings, setRatings] = useState<Record<string, ServiceRating>>({});
  const [feedback, setFeedback] = useState<ServiceFeedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [clockTick, setClockTick] = useState(0);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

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

  const fetchRatings = useCallback(async () => {
    if (!user) return;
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

  const expirePending = useCallback(async () => {
    const { data } = await supabase.rpc("expirar_solicitudes_pendientes");
    if (typeof data === "number" && data > 0) {
      await fetchSolicitudes();
    }
  }, [fetchSolicitudes]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => setLoading(false));
      return;
    }

    Promise.resolve().then(() => {
      setClockTick(Date.now());
      void expirePending();
      void fetchSolicitudes();
      void fetchRatings();
    });

    const interval = setInterval(() => {
      setClockTick(Date.now());
      void expirePending();
    }, 30000);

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
  }, [authLoading, user, fetchSolicitudes, fetchRatings, expirePending]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-zinc-600 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#171717]" />
        <span>Cargando tus solicitudes...</span>
      </div>
    );
  }

  const handleChanged = async () => {
    await Promise.all([fetchSolicitudes(), fetchRatings()]);
  };

  const content = (
    <div className="max-w-[1360px] mx-auto px-5 sm:px-9 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] text-[#171717]">
            Mis solicitudes
          </h1>
        </div>

        <Link
          href="/panel/cliente"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#171717] hover:bg-zinc-800 text-white font-semibold text-xs shadow-lg shadow-black/10 transition shrink-0"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          <span>Nuevo Traslado</span>
        </Link>
      </div>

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
            const fotoCargaUrl = getStoragePublicUrl(
              CARGO_PHOTOS_BUCKET,
              sol.foto_carga_path
            );
            const canceladoEl = formatDate(sol.cancelado_at);
            const completadoEl = formatDate(sol.completado_at);
            const expiraDate = sol.expira_at ? new Date(sol.expira_at) : null;
            const expiraHora = expiraDate
              ? expiraDate.toLocaleTimeString("es-PE", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : null;
            const expiraEnMin =
              expiraDate && clockTick > 0
                ? Math.ceil((expiraDate.getTime() - clockTick) / 60000)
                : null;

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

                  <ServiceStatusBadge
                    estado={sol.estado}
                    label={
                      sol.estado === "Pendiente"
                        ? "Pendiente (Buscando conductor)"
                        : sol.estado
                    }
                  />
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

                    {fotoCargaUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoPreview(fotoCargaUrl)}
                        className="ml-6 inline-flex items-center gap-2 p-1.5 pr-3 rounded-xl border border-zinc-200 bg-white hover:border-amber-300 transition cursor-pointer"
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

                  <div className="md:col-span-5 p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 flex flex-col justify-between space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500 font-semibold">Total del Traslado:</span>
                      <span className="text-lg font-bold text-[#171717]">
                        {money(sol.precio_total)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-amber-700">
                      <span className="flex items-center gap-1.5 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Garantía retenida (15%):
                      </span>
                      <span className="font-bold">{money(sol.deposito_cliente)}</span>
                    </div>
                    <div className="flex justify-between items-center text-emerald-700">
                      <span>Pago directo al conductor (85%):</span>
                      <span className="font-bold">{money(efectivoRestante)}</span>
                    </div>
                  </div>
                </div>

                {(sol.estado === "Asignado" ||
                  sol.estado === "EnCurso" ||
                  sol.estado === "Completado") && (
                  <AssignedVehicleCard solicitudId={sol.id} />
                )}

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-4 border-t border-zinc-100">
                  <div className="text-[12px] text-zinc-500 space-y-1">
                    {sol.estado === "Pendiente" && expiraHora && (
                      <p
                        className={`flex items-center gap-1.5 font-semibold ${
                          expiraEnMin !== null && expiraEnMin <= 5
                            ? "text-amber-700"
                            : "text-blue-700"
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        Esperando aceptación · vence a las {expiraHora}
                        {expiraEnMin !== null && expiraEnMin > 0
                          ? ` (${expiraEnMin} min restantes)`
                          : " · expirando..."}
                      </p>
                    )}

                    {sol.estado === "Completado" && (
                      <p className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Servicio completado
                        {completadoEl ? ` el ${completadoEl}` : ""} · Depósito liquidado
                        al transportista
                      </p>
                    )}

                    {sol.estado === "Cancelado" && (
                      <>
                        <p className="flex items-center gap-1.5 text-zinc-600 font-semibold">
                          <X className="w-3.5 h-3.5" />
                          Servicio cancelado
                          {canceladoEl ? ` el ${canceladoEl}` : ""}
                        </p>
                        {sol.motivo_cancelacion && (
                          <p>
                            <strong className="text-zinc-700">Motivo:</strong>{" "}
                            {sol.motivo_cancelacion}
                          </p>
                        )}
                        {sol.cancelado_por === user?.id ? (
                          Number(sol.compensacion) > 0 ? (
                            <>
                              <p className="text-red-700 font-semibold">
                                Penalidad aplicada (100% del adelanto):{" "}
                                {money(Number(sol.deposito_cliente))}
                              </p>
                              <p className="text-amber-700 font-semibold">
                                Compensación al transportista:{" "}
                                {money(Number(sol.compensacion))}
                              </p>
                              {Number(sol.deposito_cliente) -
                                Number(sol.compensacion) >
                                0 && (
                                <p>
                                  Retención de plataforma:{" "}
                                  {money(
                                    Number(sol.deposito_cliente) -
                                      Number(sol.compensacion)
                                  )}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-emerald-700 font-semibold">
                              Adelanto devuelto:{" "}
                              {money(Number(sol.deposito_cliente))}
                            </p>
                          )
                        ) : (
                          Number(sol.compensacion) > 0 && (
                            <p className="text-emerald-700 font-semibold">
                              Compensación recibida:{" "}
                              {money(Number(sol.compensacion))}
                            </p>
                          )
                        )}
                      </>
                    )}

                    {sol.estado === "EnCurso" && (
                      <p className="flex items-center gap-1.5 text-blue-700 font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        El transportista está realizando el traslado
                      </p>
                    )}

                    {sol.estado === "Asignado" && (
                      <p className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Transportista asignado · A la espera del inicio del
                        servicio
                      </p>
                    )}

                    {sol.estado === "Pendiente" && (
                      <p className="flex items-center gap-1.5 text-amber-700 font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        Buscando un transportista compatible
                      </p>
                    )}
                  </div>

                  <ClientServiceActions
                    solicitud={sol}
                    rating={ratings[sol.id]}
                    onChanged={handleChanged}
                    onFeedback={setFeedback}
                    className="lg:justify-end"
                  />
                </div>
              </div>
            );
          })}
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
