"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, User } from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";
import RevealOnScroll from "@/components/ui/RevealOnScroll";

export default function PublicCarrierLanding() {
  const { user } = useAuth();
  const [carrierCount, setCarrierCount] = useState<number | null>(null);
  const isCarrier = user?.role === "transportista";

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let active = true;
    const loadStats = async () => {
      try {
        const { count } = await supabase
          .from("transportistas")
          .select("*", { count: "exact", head: true });
        if (active && typeof count === "number") {
          setCarrierCount(count);
        }
      } catch {
        // Silencioso si no hay acceso público a la tabla
      }
    };

    loadStats();
    return () => {
      active = false;
    };
  }, []);

  const benefits = [
    {
      tag: "Tu propia unidad",
      title: "Viajes según tu vehículo",
      image:
        "https://images.unsplash.com/photo-1780765904257-14cb38c00c78?auto=format&fit=crop&w=1000&q=80",
      description:
        "Visualiza solo las solicitudes de clientes que coinciden con la categoría de tu unidad.",
    },
    {
      tag: "Multiflotilla",
      title: "Registra más de un vehículo",
      image:
        "https://images.unsplash.com/photo-1772631300201-b34b1ea7ce1c?auto=format&fit=crop&w=1000&q=80",
      description:
        "Si tienes más de una movilidad propia, adminístralas todas desde tu perfil.",
    },
    {
      tag: "Autonomía total",
      title: "Elige tus traslados",
      image:
        "https://images.unsplash.com/photo-1795357586322-ba87d6222bb1?auto=format&fit=crop&w=1000&q=80",
      description:
        "Trabaja de forma independiente revisando origen, destino y distancia antes de aceptar.",
    },
  ];

  return (
    <div className="bg-white text-[#000d10]">
      {/* Hero de Transportistas con transportistas.jpg */}
      <section className="relative overflow-hidden py-20 sm:py-28 bg-[#000d10] text-white">
        <img
          src="/transportistas.jpg"
          alt="Red de transportistas CarGoo"
          className="absolute inset-0 w-full h-full object-cover object-center animate-slow-zoom"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,13,16,0.55) 0%, rgba(0,13,16,0.30) 50%, rgba(0,13,16,0.70) 100%)",
          }}
        />
        <div className="relative z-10 max-w-[1200px] mx-auto px-6 sm:px-8">
          <div className="max-w-3xl space-y-6 animate-fade-up">
            <span className="text-[17px] font-bold text-white/80 block">
              Red de Transportistas CarGoo®
            </span>
            <h1 className="text-[42px] sm:text-[63px] font-bold tracking-[-0.02em] leading-none text-white">
              Pon tu unidad en marcha
              <br />
              en toda Huamanga.
            </h1>
            <p className="text-[18px] leading-[1.61] text-white/90 max-w-2xl">
              ¿Tienes moto, auto, camioneta o camión propio? Regístrate como conductor
              independiente y recibe solicitudes compatibles con tu vehículo.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-4">
              {isCarrier ? (
                <Link
                  href="/carrier/requests"
                  className="inline-flex items-center gap-3 bg-white text-[#000d10] text-[17px] font-bold pl-3 pr-[22px] py-2.5 rounded-full hover:bg-[#bc7155] hover:text-white transition"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName || user.email}
                      className="w-8 h-8 rounded-full object-cover border border-[#000d10]/20 shrink-0"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#000d10]/10 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-[#000d10]" />
                    </span>
                  )}
                  <span>Ir a Mi panel</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login?redirect=/carrier/requests"
                    className="inline-flex items-center gap-2 bg-white text-[#000d10] text-[17px] font-bold px-[22px] py-[15px] rounded-full hover:bg-[#bc7155] hover:text-white transition"
                  >
                    <span>Iniciar sesión</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/register?role=transportista"
                    className="inline-flex items-center justify-center bg-transparent text-white border border-white text-[17px] font-bold px-[22px] py-[15px] rounded-full hover:bg-white hover:text-[#000d10] transition"
                  >
                    Crear cuenta como transportista
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Estadística destacada y tarjetas visuales */}
      <section className="py-20 bg-[#f4efe8]">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 bg-[#bc7155] text-white p-10 flex flex-col justify-between">
                <div>
                  <span className="text-[16px] font-bold opacity-90 block mb-3">
                    Comunidad independiente
                  </span>
                  <p className="text-[52px] sm:text-[63px] font-bold tracking-[-0.02em] leading-none">
                    {carrierCount !== null ? `${carrierCount}+` : "Activa"}
                  </p>
                  <p className="text-[18px] leading-[1.61] mt-4 opacity-95">
                    Conductores independientes con licencia y vehículo propio conectados a
                    clientes en Ayacucho.
                  </p>
                </div>
                <div className="mt-8">
                  <Link
                    href={
                      isCarrier
                        ? "/carrier/requests"
                        : "/register?role=transportista"
                    }
                    className="inline-flex items-center gap-2 bg-white text-[#000d10] text-[17px] font-bold px-[22px] py-[15px] rounded-full hover:bg-[#000d10] hover:text-white transition"
                  >
                    <span>
                      {isCarrier ? "Ir a Mi panel" : "Registrar mi unidad"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 overflow-hidden group bg-white">
                <img
                  src="/inicio3.jpg"
                  alt="Conductores CarGoo con unidad propia"
                  className="w-full h-full min-h-[280px] object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {benefits.map((item, idx) => (
              <RevealOnScroll key={item.title} delayMs={idx * 90}>
                <div className="bg-white group overflow-hidden border border-[#d5d3d4]/70 hover:border-[#000d10] transition-all duration-300 hover:-translate-y-1.5 h-full flex flex-col">
                  <div className="overflow-hidden h-52">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                  <div className="p-7 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#bc7155]">
                      {item.tag}
                    </span>
                    <h3 className="text-[22px] font-bold text-[#000d10] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[16px] text-[#8e8e95] leading-[1.6]">
                      {item.description}
                    </p>
                  </div>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
