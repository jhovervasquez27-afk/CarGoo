"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function HomeHeroActions() {
  const { user } = useAuth();

  if (user) {
    const panelHref =
      user.role === "transportista" ? "/carrier/requests" : "/panel/cliente";

    return (
      <div className="flex flex-wrap items-center gap-4 lg:justify-end">
        <Link
          href={panelHref}
          className="inline-flex items-center gap-3 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-[16px] font-bold pl-3 pr-6 py-2.5 rounded-full hover:from-amber-300 hover:to-orange-400 shadow-lg shadow-orange-500/25 transition-all"
        >
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName || user.email}
              className="w-8 h-8 rounded-full object-cover border border-black/20 shrink-0"
            />
          ) : (
            <span className="w-8 h-8 rounded-full bg-[#171717]/15 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-[#171717]" />
            </span>
          )}
          <span>Entrar a Mi panel</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 lg:justify-end">
      <Link
        href="/quote"
        className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-[16px] font-bold px-6 py-3.5 rounded-full hover:from-amber-300 hover:to-orange-400 shadow-lg shadow-orange-500/25 transition-all"
      >
        <span>Cotizar traslado</span>
        <ArrowRight className="w-4 h-4" />
      </Link>

      <Link
        href="/carrier/vehicle"
        className="inline-flex items-center justify-center bg-[#171717]/75 backdrop-blur-md text-white border border-white/25 text-[16px] font-semibold px-6 py-3.5 rounded-full hover:bg-white hover:text-[#171717] transition-all"
      >
        Soy transportista
      </Link>
    </div>
  );
}
