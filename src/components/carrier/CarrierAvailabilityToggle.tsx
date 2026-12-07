"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import type { ServiceFeedback } from "@/types/service";
import { AlertCircle, CheckCircle2, Loader2, Power, Radio } from "lucide-react";

interface CarrierAvailabilityToggleProps {
  onFeedback?: (feedback: ServiceFeedback) => void;
}

export default function CarrierAvailabilityToggle({
  onFeedback,
}: CarrierAvailabilityToggleProps) {
  const { user } = useAuth();
  const [disponible, setDisponible] = useState(false);
  const [disponibleHasta, setDisponibleHasta] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [clockTick, setClockTick] = useState(0);
  const [localFeedback, setLocalFeedback] = useState<ServiceFeedback | null>(
    null
  );
  const disponibleRef = useRef(false);

  const notify = useCallback(
    (feedback: ServiceFeedback) => {
      if (onFeedback) {
        onFeedback(feedback);
        return;
      }
      setLocalFeedback(feedback);
    },
    [onFeedback]
  );

  useEffect(() => {
    if (!localFeedback) return;
    const timer = setTimeout(() => setLocalFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [localFeedback]);

  const fetchDisponibilidad = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("transportistas")
      .select("disponible, disponible_hasta")
      .eq("id", user.id)
      .maybeSingle();

    if (!data) {
      disponibleRef.current = false;
      setDisponible(false);
      setDisponibleHasta(null);
      return;
    }

    const next = Boolean(data.disponible);
    if (disponibleRef.current && !next) {
      notify({
        tipo: "ok",
        texto:
          "Tu disponibilidad se desactivó automáticamente después de una hora. Actívala nuevamente para recibir solicitudes.",
      });
    }

    disponibleRef.current = next;
    setDisponible(next);
    setDisponibleHasta(data.disponible_hasta ?? null);
    setClockTick(Date.now());
  }, [user, notify]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const sync = async () => {
      await supabase.rpc("expirar_disponibilidad_transportistas");
      if (!active) return;
      await fetchDisponibilidad();
    };

    Promise.resolve().then(() => {
      if (active) void sync();
    });

    const timer = setInterval(sync, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, fetchDisponibilidad]);

  const handleToggle = async () => {
    if (loading || !user) return;
    setLoading(true);

    try {
      const next = !disponible;
      const { data, error } = await supabase.rpc(
        "cambiar_disponibilidad_transportista",
        { p_disponible: next }
      );

      if (error) throw error;

      const result = data as {
        disponible: boolean;
        disponible_hasta: string | null;
      };

      disponibleRef.current = result.disponible;
      setDisponible(result.disponible);
      setDisponibleHasta(result.disponible_hasta);
      setClockTick(Date.now());
      notify({
        tipo: "ok",
        texto: result.disponible
          ? "Disponibilidad activada por 1 hora. Aparecerás en las solicitudes de clientes compatibles."
          : "Disponibilidad desactivada. No recibirás nuevas solicitudes hasta que vuelvas a activarla.",
      });
    } catch (err: unknown) {
      notify({
        tipo: "error",
        texto:
          err instanceof Error
            ? err.message
            : "No se pudo actualizar tu disponibilidad.",
      });
    } finally {
      setLoading(false);
    }
  };

  const minutosRestantes =
    disponible && disponibleHasta && clockTick > 0
      ? Math.max(
          Math.ceil((new Date(disponibleHasta).getTime() - clockTick) / 60000),
          0
        )
      : null;

  const horaFin = disponibleHasta
    ? new Date(disponibleHasta).toLocaleTimeString("es-PE", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <>
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        title={
          disponible
            ? `Disponible hasta las ${horaFin ?? "--:--"}. Clic para desactivar.`
            : "Clic para activar tu disponibilidad por 1 hora."
        }
        aria-pressed={disponible}
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-[12px] sm:text-[13px] font-bold transition-all duration-200 cursor-pointer disabled:opacity-60 border ${
          disponible
            ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25"
            : "bg-white/5 border-white/15 text-zinc-300 hover:bg-white/10"
        }`}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : disponible ? (
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
        ) : (
          <Radio className="w-4 h-4 shrink-0 text-zinc-400" />
        )}

        <span className="hidden sm:inline">
          {loading
            ? "Actualizando..."
            : disponible
            ? "Disponible"
            : "Activar disponibilidad"}
        </span>

        {!loading && disponible && minutosRestantes !== null && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-200/90">
            · {minutosRestantes} min
          </span>
        )}

        <Power
          className={`w-3.5 h-3.5 shrink-0 ${
            disponible ? "text-emerald-300" : "text-zinc-500"
          }`}
        />
      </button>

      {localFeedback && (
        <div
          role="status"
          className={`fixed bottom-24 sm:bottom-6 right-4 z-[60] max-w-sm p-3.5 rounded-2xl border shadow-xl text-[12px] font-semibold flex items-start gap-2 ${
            localFeedback.tipo === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {localFeedback.tipo === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span>{localFeedback.texto}</span>
        </div>
      )}
    </>
  );
}
