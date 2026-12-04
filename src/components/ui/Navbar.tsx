"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/ui/Logo";
import {
  Truck,
  Calculator,
  LogOut,
  User,
  Menu,
  X,
  ShieldAlert,
  Wallet,
  ClipboardList,
} from "lucide-react";

export default function Navbar() {
  const { user, isConfigured, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const pathname = usePathname();

  const isActive = (path: string) => pathname === path;

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setMobileMenuOpen(false);
    await signOut();
    window.location.assign("/login");
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo oficial */}
          <Logo size="md" />

          {/* Navegación para escritorio */}
          <nav className="hidden md:flex items-center gap-6">
            <Link
              href="/"
              className={`text-sm font-semibold transition-colors ${
                isActive("/") ? "text-blue-600 font-bold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Inicio
            </Link>
            <Link
              href="/quote"
              className={`text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                isActive("/quote") ? "text-blue-600 font-bold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Calculator className="w-4 h-4 text-orange-500" />
              <span>Cotizar Traslado</span>
            </Link>
            <Link
              href="/carrier/vehicle"
              className={`text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                isActive("/carrier/vehicle") ? "text-blue-600 font-bold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Truck className="w-4 h-4 text-[#0F2449]" />
              <span>Soy Transportista</span>
            </Link>

            {user?.role === "transportista" && (
              <Link
                href="/carrier/requests"
                className={`text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                  isActive("/carrier/requests") ? "text-blue-600 font-bold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ClipboardList className="w-4 h-4 text-emerald-600" />
                <span>Solicitudes</span>
              </Link>
            )}
          </nav>

          {/* Acciones de Autenticación y Billetera para escritorio */}
          <div className="hidden md:flex items-center gap-3">
            {!isConfigured && (
              <span
                title="Supabase en modo local (credenciales pendientes)"
                className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md flex items-center gap-1"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                <span>Modo Local</span>
              </span>
            )}

            {user ? (
              <div className="flex items-center gap-3">
                {/* Acceso rápido a Billetera CarGoo (HU-06) */}
                <Link
                  href="/wallet"
                  title="Ver o recargar billetera virtual"
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                    isActive("/wallet")
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>S/ {(user.saldoDisponible ?? 0).toFixed(2)}</span>
                </Link>
                  {user.avatarUrl ? (
                      <img
                          src={user.avatarUrl}
                          alt={user.fullName || user.email}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0"
                      />
                  ) : (
                      <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 border border-slate-200 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4" />
                      </div>
                  )}

                <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
                  <div className="flex flex-col text-right">
                    <span className="text-xs font-bold text-slate-900">{user.fullName || user.email}</span>
                    <span className="text-[10px] uppercase font-bold text-blue-600 tracking-wider">
                      {user.role === "transportista" ? "Transportista" : "Cliente"}
                    </span>
                  </div>
                  <button
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    title="Cerrar sesión"
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-blue-600 px-3 py-2 rounded-lg transition"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/register"
                  className="text-sm font-bold bg-[#F97316] text-white hover:bg-[#EA580C] px-4 py-2 rounded-lg transition shadow-sm hover:shadow"
                >
                  Registrarse
                </Link>
              </div>
            )}
          </div>

          {/* Botón hamburguesa móvil */}
          <div className="flex md:hidden items-center gap-2">
            {user && (
              <Link
                href="/wallet"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>S/ {(user.saldoDisponible ?? 0).toFixed(2)}</span>
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition"
              aria-label="Abrir menú"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Menú móvil desplegable */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-semibold text-slate-700 hover:bg-slate-100"
          >
            Inicio
          </Link>
          <Link
            href="/quote"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-base font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Calculator className="w-5 h-5 text-orange-500" />
            Cotizar Traslado
          </Link>
          <Link
            href="/carrier/vehicle"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-base font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Truck className="w-5 h-5 text-[#0F2449]" />
            Soy Transportista
          </Link>

          {user?.role === "transportista" && (
            <Link
              href="/carrier/requests"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-base font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ClipboardList className="w-5 h-5 text-emerald-600" />
              Panel de Solicitudes
            </Link>
          )}

          {user && (
            <Link
              href="/wallet"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded-lg text-base font-semibold text-emerald-800 bg-emerald-50"
            >
              <span className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-600" />
                Mi Billetera
              </span>
              <span className="font-bold">S/ {(user.saldoDisponible ?? 0).toFixed(2)}</span>
            </Link>
          )}

          <div className="pt-4 border-t border-slate-200">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 px-3 py-2 bg-slate-50 rounded-lg">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName || user.email}
                      className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-bold text-slate-900">{user.fullName}</p>
                    <p className="text-xs text-slate-500 capitalize">{user.role}</p>
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-red-200 text-red-600 font-semibold text-sm hover:bg-red-50 disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4" />
                  {isSigningOut ? "Cerrando sesión..." : "Cerrar sesión"}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-4 py-2.5 rounded-lg border border-slate-300 font-semibold text-sm text-slate-700 hover:bg-slate-50"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#F97316] font-bold text-sm text-white hover:bg-[#EA580C]"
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