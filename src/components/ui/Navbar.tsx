"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/ui/Logo";
import { Menu, X, ArrowRight, User } from "lucide-react";

export default function Navbar() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (path: string) => pathname === path;
  const panelHref =
    user?.role === "transportista" ? "/carrier/requests" : "/panel/cliente";

  const renderUserAvatar = () =>
    user?.avatarUrl ? (
      <img
        src={user.avatarUrl}
        alt={user.fullName || user.email}
        className="w-7 h-7 rounded-full object-cover border border-black/10 shrink-0"
      />
    ) : (
      <span className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0">
        <User className="w-4 h-4 text-zinc-700" />
      </span>
    );

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-black/10 text-zinc-900">
      <div className="max-w-[1280px] mx-auto px-6 sm:px-8">
        <div className="flex items-center justify-between h-20">
          <Logo size="md" variant="light" />

          {/* Navegación principal pública */}
          <nav className="hidden md:flex items-center gap-8">
            <Link
              href="/"
              className={`text-[16px] transition-colors ${
                isActive("/")
                  ? "text-orange-600 font-bold"
                  : "text-zinc-600 hover:text-zinc-950 font-medium"
              }`}
            >
              Inicio
            </Link>
            <Link
              href="/quote"
              className={`text-[16px] transition-colors ${
                isActive("/quote")
                  ? "text-orange-600 font-bold"
                  : "text-zinc-600 hover:text-zinc-950 font-medium"
              }`}
            >
              Cotizar
            </Link>
            <Link
              href="/carrier/vehicle"
              className={`text-[16px] transition-colors ${
                isActive("/carrier/vehicle")
                  ? "text-orange-600 font-bold"
                  : "text-zinc-600 hover:text-zinc-950 font-medium"
              }`}
            >
              Transportistas
            </Link>
          </nav>

          {/* Acciones de cuenta */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link
                href={panelHref}
                className="inline-flex items-center gap-2.5 text-[15px] font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 hover:from-amber-300 hover:to-orange-400 pl-2.5 pr-5 py-2 rounded-full shadow-md shadow-orange-500/20 transition-all"
              >
                {renderUserAvatar()}
                <span>Entrar a Mi panel</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-[15px] font-semibold text-zinc-700 hover:text-zinc-950 px-4 py-2 rounded-full hover:bg-zinc-100 transition"
                >
                  Ingresar
                </Link>
                <Link
                  href="/register"
                  className="text-[15px] font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 hover:from-amber-300 hover:to-orange-400 px-5 py-2.5 rounded-full shadow-md shadow-orange-500/20 transition-all"
                >
                  Registrarse
                </Link>
              </div>
            )}
          </div>

          {/* Menú móvil */}
          <div className="flex md:hidden items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-10 h-10 rounded-full bg-zinc-100 border border-black/10 text-zinc-800 flex items-center justify-center transition"
              aria-label="Abrir menú"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Menú móvil desplegable */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-black/10 bg-white px-6 pt-4 pb-8 space-y-3">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[19px] font-bold text-zinc-900"
          >
            Inicio
          </Link>
          <Link
            href="/quote"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[19px] font-medium text-zinc-600"
          >
            Cotizar
          </Link>
          <Link
            href="/carrier/vehicle"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[19px] font-medium text-zinc-600"
          >
            Transportistas
          </Link>

          <div className="pt-5 border-t border-black/10">
            {user ? (
              <Link
                href={panelHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2.5 py-3 px-4 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 font-bold text-[16px] text-zinc-950"
              >
                {renderUserAvatar()}
                <span>Entrar a Mi panel</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center py-3 rounded-full border border-zinc-300 font-bold text-[16px] text-zinc-900"
                >
                  Ingresar
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center py-3 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 font-bold text-[16px] text-zinc-950"
                >
                  Registrarse
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
