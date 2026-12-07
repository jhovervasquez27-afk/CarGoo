"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import RoleProfileBar, { ProfileTabItem } from "@/components/ui/RoleProfileBar";
import CarrierAvailabilityToggle from "@/components/carrier/CarrierAvailabilityToggle";
import {
  Calculator,
  Clock,
  UserCog,
  ClipboardList,
  Truck,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Wallet,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const MONTOS_RAPIDOS = [20, 50, 100, 200];

export default function WalletPage() {
  const { user, isLoading, refreshProfile } = useAuth();
  const [monto, setMonto] = useState<string>("50");
  const [loadingRecarga, setLoadingRecarga] = useState(false);
  const [mensaje, setMensaje] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);

  const handleRecargar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);

    const valorNumerico = parseFloat(monto);
    if (isNaN(valorNumerico) || valorNumerico <= 0) {
      setMensaje({
        tipo: "error",
        texto: "Ingresa un monto válido mayor a S/ 0.00.",
      });
      return;
    }

    setLoadingRecarga(true);
    try {
      const { error } = await supabase.rpc("recargar_billetera", {
        p_monto: valorNumerico,
      });

      if (error) throw error;

      await refreshProfile();
      setMensaje({
        tipo: "ok",
        texto: `Recarga exitosa. Se añadieron S/ ${valorNumerico.toFixed(
          2
        )} a tu saldo disponible.`,
      });
      setMonto("");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al procesar la recarga.";
      setMensaje({ tipo: "error", texto: msg });
    } finally {
      setLoadingRecarga(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-900" />
        <span>Cargando billetera...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl shadow-lg border border-black/5 text-center space-y-4">
        <h2 className="text-[22px] font-bold text-zinc-900">
          Inicia sesión para ver tu billetera
        </h2>
        <p className="text-[16px] text-zinc-500">
          Accede con tu cuenta de Cliente o Transportista para gestionar tu saldo.
        </p>
        <Link
          href="/login?redirect=/wallet"
          className="inline-block px-6 py-3 bg-[#171717] text-white font-bold rounded-full hover:bg-amber-500 hover:text-zinc-950 transition"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  const panelPath =
    user.role === "transportista" ? "/carrier/requests" : "/panel/cliente";

  const sidebarTabs: ProfileTabItem[] =
    user.role === "transportista"
      ? [
          {
            id: "requests",
            label: "Solicitudes",
            icon: <ClipboardList className="w-5 h-5" />,
            href: "/carrier/requests",
            active: false,
          },
          {
            id: "vehicle",
            label: "Mis vehículos",
            icon: <Truck className="w-5 h-5" />,
            href: "/panel/transportista/vehiculo",
            active: false,
          },
        ]
      : [
          {
            id: "new",
            label: "Nueva cotización",
            icon: <Calculator className="w-5 h-5" />,
            href: "/panel/cliente",
            active: false,
          },
          {
            id: "history",
            label: "Historial",
            icon: <Clock className="w-5 h-5" />,
            href: "/panel/cliente",
            active: false,
          },
          {
            id: "profile",
            label: "Editar perfil",
            icon: <UserCog className="w-5 h-5" />,
            href: "/panel/cliente",
            active: false,
          },
        ];

  return (
    <RoleProfileBar
      user={user}
      headerActions={
        user.role === "transportista" ? <CarrierAvailabilityToggle /> : undefined
      }
      tabs={sidebarTabs}
    >
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8 animate-fade-up">
        {/* Encabezado + Volver al panel */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] leading-tight text-zinc-900">
              Billetera
            </h1>
          </div>

          <Link
            href={panelPath}
            className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[14px] font-bold px-6 py-3 rounded-full shadow-md shadow-black/10 transition-all self-start sm:self-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al panel</span>
          </Link>
        </div>

        {/* Tarjetas de Saldos alternando Oscuro + Degradado Cálido + Vidrio Claro */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Oscura */}
          <div className="relative overflow-hidden bg-[#171717] text-white rounded-3xl p-7 shadow-xl shadow-black/10 flex flex-col justify-between min-h-[195px] transition-all duration-300 hover:-translate-y-1">
            <div
              className="absolute -right-8 -top-8 w-40 h-40 rounded-full opacity-25 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle, #f59e0b 0%, transparent 70%)",
              }}
            />

            <div className="relative z-10 flex items-center justify-between">
              <span className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full">
                Disponible
              </span>
            </div>

            <div className="relative z-10 mt-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-[13px] text-zinc-400 font-medium">
                  Saldo para operar
                </p>
                <p className="text-[34px] font-bold tracking-tight mt-0.5 leading-none">
                  S/ {user.saldoDisponible.toFixed(2)}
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
          </div>

          {/* Card 2: Degradado cálido */}
          <div className="bg-gradient-to-br from-amber-400 via-orange-500 to-orange-600 text-zinc-950 rounded-3xl p-7 shadow-xl shadow-orange-500/20 flex flex-col justify-between min-h-[195px] transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-2xl bg-black/15 text-zinc-950 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <span className="text-xs font-bold bg-black/10 text-zinc-950 px-3 py-1 rounded-full">
                Garantía
              </span>
            </div>

            <div className="mt-5">
              <p className="text-[13px] text-zinc-900/80 font-bold">
                Saldo retenido en servicios
              </p>
              <p className="text-[34px] font-bold tracking-tight mt-0.5 leading-none">
                S/ {user.saldoRetenido.toFixed(2)}
              </p>
            </div>
          </div>

          {/* Card 3: Translúcida / Vidrio */}
          <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-7 flex flex-col justify-between min-h-[195px] transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                Activa
              </span>
            </div>

            <div className="mt-5">
              <p className="text-[13px] text-zinc-500 font-medium">
                Balance total de cuenta
              </p>
              <p className="text-[34px] font-bold text-zinc-900 tracking-tight mt-0.5 leading-none">
                S/ {(user.saldoDisponible + user.saldoRetenido).toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {/* Formulario de Recarga */}
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-9 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
            <div>
              <h2 className="text-[22px] font-bold text-zinc-900">
                Recargar saldo
              </h2>
              <p className="text-[15px] text-zinc-500 mt-1">
                Selecciona un monto rápido o ingresa la cantidad que deseas acreditar.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-3.5 py-1.5 rounded-full self-start sm:self-auto">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Acreditación inmediata</span>
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            {MONTOS_RAPIDOS.map((valor) => (
              <button
                key={valor}
                type="button"
                onClick={() => setMonto(String(valor))}
                className={`px-6 py-3 rounded-full text-[15px] font-bold transition-all duration-200 cursor-pointer ${
                  monto === String(valor)
                    ? "bg-[#171717] text-amber-400 shadow-md scale-[1.03]"
                    : "bg-[#f5f5f7] text-zinc-800 hover:bg-zinc-200/80"
                }`}
              >
                + S/ {valor}
              </button>
            ))}
          </div>

          <form onSubmit={handleRecargar} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Monto a recargar (S/)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[16px] font-bold text-zinc-400">
                  S/
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="50.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 focus:bg-white focus:border-zinc-900 outline-none text-zinc-900 font-bold text-[18px] transition"
                  required
                />
              </div>
            </div>

            {mensaje && (
              <div
                className={`p-4 rounded-2xl border text-sm font-semibold flex items-center gap-2.5 ${
                  mensaje.tipo === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {mensaje.tipo === "ok" ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                )}
                <span>{mensaje.texto}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={loadingRecarga}
                className="flex-1 py-4 px-6 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-zinc-950 font-bold text-[15px] rounded-full shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
              >
                {loadingRecarga ? "Procesando recarga..." : "Confirmar recarga"}
              </button>

              <Link
                href={panelPath}
                className="inline-flex items-center justify-center gap-2 py-4 px-6 bg-[#171717] text-white hover:bg-zinc-800 font-bold text-[15px] rounded-full transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al panel</span>
              </Link>
            </div>
          </form>
        </div>
      </div>
    </RoleProfileBar>
  );
}
