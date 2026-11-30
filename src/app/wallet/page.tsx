"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";

const MONTOS_RAPIDOS = [20, 50, 100, 200];

export default function WalletPage() {
  const { user, isLoading, refreshProfile } = useAuth();
  const [monto, setMonto] = useState<string>("50");
  const [loadingRecarga, setLoadingRecarga] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const handleRecargar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);

    const valorNumerico = parseFloat(monto);
    if (isNaN(valorNumerico) || valorNumerico <= 0) {
      setMensaje({ tipo: "error", texto: "Ingresa un monto válido mayor a S/ 0.00." });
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
        texto: `¡Recarga simulada exitosa! Se añadieron S/ ${valorNumerico.toFixed(2)} a tu saldo disponible.`,
      });
      setMonto("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al procesar la recarga.";
      setMensaje({ tipo: "error", texto: msg });
    } finally {
      setLoadingRecarga(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-600">
        Cargando billetera...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-16 p-6 bg-white rounded-2xl border border-slate-200 text-center shadow-sm">
        <h2 className="text-xl font-bold text-slate-900 mb-2">Inicia sesión para ver tu billetera</h2>
        <p className="text-sm text-slate-600 mb-6">
          Necesitas una cuenta de Cliente o Transportista en CarGoo Huamanga.
        </p>
        <Link
          href="/login"
          className="inline-block px-5 py-2.5 bg-slate-900 text-white font-medium rounded-xl hover:bg-slate-800"
        >
          Ir a Iniciar Sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="mb-8">
        <span className="inline-block text-xs font-semibold uppercase tracking-wider text-orange-600 bg-orange-50 px-3 py-1 rounded-full mb-2">
          Release 2 · HU-06
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Billetera CarGoo</h1>
        <p className="text-slate-600 text-sm mt-1">
          Administra tu saldo virtual para cubrir depósitos de reserva (15%) o garantías de servicio (25%).
        </p>
      </div>

      {/* Tarjetas de Saldos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saldo Disponible
          </p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-2">
            S/ {user.saldoDisponible.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Listo para confirmar traslados o aceptar solicitudes.
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saldo Retenido en Garantía
          </p>
          <p className="text-3xl font-extrabold text-amber-600 mt-2">
            S/ {user.saldoRetenido.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Bloqueado temporalmente en servicios pendientes o asignados.
          </p>
        </div>
      </div>

      {/* Formulario de Recarga Simulada */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 mb-1">Recarga de Saldo Simulado</h2>
        <p className="text-sm text-slate-500 mb-5">
          Selecciona un monto rápido o digita la cantidad que deseas acreditar en tu cuenta.
        </p>

        <div className="flex flex-wrap gap-2 mb-5">
          {MONTOS_RAPIDOS.map((valor) => (
            <button
              key={valor}
              type="button"
              onClick={() => setMonto(String(valor))}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition ${
                monto === String(valor)
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              + S/ {valor}
            </button>
          ))}
        </div>

        <form onSubmit={handleRecargar} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Monto a recargar (S/)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              placeholder="Ej. 50.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
              required
            />
          </div>

          {mensaje && (
            <div
              className={`p-3.5 rounded-xl text-sm font-medium ${
                mensaje.tipo === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {mensaje.texto}
            </div>
          )}

          <button
            type="submit"
            disabled={loadingRecarga}
            className="w-full py-3.5 px-6 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-xl transition cursor-pointer"
          >
            {loadingRecarga ? "Procesando recarga..." : "Recargar Saldo Virtual"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex justify-between items-center text-sm">
          <span className="text-slate-500">Entorno académico simulado (MVP)</span>
          <Link
            href={user.role === "transportista" ? "/carrier/requests" : "/quote"}
            className="font-semibold text-orange-600 hover:text-orange-700"
          >
            {user.role === "transportista" ? "Ir al Panel de Solicitudes →" : "Ir a Cotizar Traslado →"}
          </Link>
        </div>
      </div>
    </div>
  );
}