"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import RevealOnScroll from "@/components/ui/RevealOnScroll";

export default function PublicQuoteLanding() {
  const { user } = useAuth();
  const isClient = user?.role === "cliente";

  const features = [
    {
      tag: "Unidades propias",
      title: "Elige el vehículo adecuado",
      image:
        "https://images.unsplash.com/photo-1775048071386-8e23d45a2b92?auto=format&fit=crop&w=1000&q=80",
      description:
        "Desde motos hasta camionetas o camiones de propietarios locales.",
    },
    {
      tag: "Rutas en mapa",
      title: "Distancia real en Huamanga",
      image:
        "https://images.unsplash.com/photo-1772631300201-b34b1ea7ce1c?auto=format&fit=crop&w=1000&q=80",
      description:
        "Marca origen y destino para calcular el recorrido entre distritos.",
    },
    {
      tag: "Mudanzas y carga",
      title: "Apoyo adicional opcional",
      image:
        "https://images.unsplash.com/photo-1772724317350-520faccb15e6?auto=format&fit=crop&w=1000&q=80",
      description:
        "Indica si necesitas ayudantes para cargar y descargar tus bienes.",
    },
  ];

  return (
    <div className="bg-white text-[#000d10]">
      {/* Hero de Cotización con cotizacion.jpg */}
      <section className="relative overflow-hidden py-20 sm:py-28 bg-[#000d10] text-white">
        <img
          src="/cotizacion.jpg"
          alt="Cotizador CarGoo"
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
              Cotizador CarGoo®
            </span>
            <h1 className="text-[42px] sm:text-[63px] font-bold tracking-[-0.02em] leading-none text-white">
              Cotiza según tu carga,
              <br />
              ruta y distancia.
            </h1>
            <p className="text-[18px] leading-[1.61] text-white/90 max-w-2xl">
              Publica tu necesidad de traslado y conecta con conductores independientes en
              Huamanga que tengan la unidad exacta que buscas.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-4">
              {isClient ? (
                <Link
                  href="/panel/cliente"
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
                    href="/login?redirect=/panel/cliente"
                    className="inline-flex items-center gap-2 bg-white text-[#000d10] text-[17px] font-bold px-[22px] py-[15px] rounded-full hover:bg-[#bc7155] hover:text-white transition"
                  >
                    <span>Iniciar sesión</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/register?role=cliente"
                    className="inline-flex items-center justify-center bg-transparent text-white border border-white text-[17px] font-bold px-[22px] py-[15px] rounded-full hover:bg-white hover:text-[#000d10] transition"
                  >
                    Crear cuenta como cliente
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Tarjetas visuales con fotografías */}
      <section className="py-20 bg-[#f4efe8]">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="max-w-2xl">
              <span className="text-[14px] font-bold uppercase tracking-wider text-[#bc7155] block mb-3">
                Puente digital
              </span>
              <h2 className="text-[37px] sm:text-[52px] font-bold tracking-[-0.01em] leading-none text-[#000d10]">
                Encuentra la unidad ideal.
              </h2>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((item, idx) => (
              <RevealOnScroll key={item.title} delayMs={idx * 90}>
                <div className="bg-white group overflow-hidden border border-[#d5d3d4]/70 hover:border-[#000d10] transition-all duration-300 hover:-translate-y-1.5 h-full flex flex-col">
                  <div className="overflow-hidden h-56">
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

      {/* Banda oscura: Distancias y cobertura */}
      <section className="py-20 bg-[#0f0f1c] text-white">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 overflow-hidden group">
            <img
              src="/inicio2.jpg"
              alt="Cobertura en Huamanga"
              className="w-full h-[300px] sm:h-[360px] object-cover group-hover:scale-105 transition-transform duration-700"
            />
          </div>
          <div className="lg:col-span-6 space-y-5">
            <h2 className="text-[30px] sm:text-[37px] font-bold tracking-[-0.37px] leading-none">
              Distancias exactas en Huamanga.
            </h2>
            <p className="text-[18px] leading-[1.61] text-white/85">
              Trazamos tu recorrido real entre Ayacucho, San Juan Bautista, Carmen Alto,
              Jesús Nazareno y Andrés Avelino Cáceres para conectarte con un conductor
              disponible.
            </p>
            <div className="pt-3">
              <Link
                href={isClient ? "/panel/cliente" : "/login?redirect=/panel/cliente"}
                className="inline-flex items-center gap-2 bg-white text-[#000d10] text-[17px] font-bold px-[22px] py-[15px] rounded-full hover:bg-[#bc7155] hover:text-white transition"
              >
                <span>{isClient ? "Ir a Mi panel" : "Ingresar como cliente"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
