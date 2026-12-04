"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Wallet,
  Home,
  LogOut,
  ChevronRight,
  ChevronLeft,
  Sparkles,
} from "lucide-react";
import { UserProfile } from "@/types/auth";
import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/ui/Logo";

export interface ProfileTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}

interface RoleProfileBarProps {
  user: UserProfile;
  tabs?: ProfileTabItem[];
  children?: React.ReactNode;
}

export default function RoleProfileBar({
  user,
  tabs = [],
  children,
}: RoleProfileBarProps) {
  const { signOut } = useAuth();
  const pathname = usePathname();
  const [isExpanded, setIsExpanded] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const roleLabel = user.role === "transportista" ? "Transportista" : "Cliente";
  const isWalletActive = pathname === "/wallet";

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    await signOut();
    window.location.assign("/login");
  };

  const renderSidebarItem = (tab: ProfileTabItem, mobileDock = false) => {
    if (mobileDock) {
      const mobileClass = `w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-300 cursor-pointer ${
        tab.active
          ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
          : "text-zinc-400 hover:text-white hover:bg-white/5"
      }`;

      return tab.href ? (
        <Link
          key={tab.id}
          href={tab.href}
          title={tab.label}
          aria-label={tab.label}
          className={mobileClass}
        >
          {tab.icon}
        </Link>
      ) : (
        <button
          key={tab.id}
          type="button"
          onClick={tab.onClick}
          title={tab.label}
          aria-label={tab.label}
          className={mobileClass}
        >
          {tab.icon}
        </button>
      );
    }

    const desktopClass = isExpanded
      ? `w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[14px] font-semibold transition-all duration-200 cursor-pointer ${
          tab.active
            ? "bg-[#242427] text-amber-400 border border-amber-500/20 shadow-sm"
            : "text-zinc-400 hover:text-white hover:bg-white/5"
        }`
      : `w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-300 relative group cursor-pointer ${
          tab.active
            ? "bg-[#242427] text-amber-400 border border-amber-500/25 shadow-sm"
            : "text-zinc-400 hover:text-white hover:bg-white/5"
        }`;

    const content = (
      <>
        <span className="shrink-0">{tab.icon}</span>
        {isExpanded ? (
          <span className="truncate">{tab.label}</span>
        ) : (
          <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap bg-[#242427] text-white text-xs font-semibold px-3.5 py-1.5 rounded-full opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200 border border-white/10 shadow-lg">
            {tab.label}
          </span>
        )}
      </>
    );

    return tab.href ? (
      <Link
        key={tab.id}
        href={tab.href}
        title={isExpanded ? undefined : tab.label}
        aria-label={tab.label}
        className={desktopClass}
      >
        {content}
      </Link>
    ) : (
      <button
        key={tab.id}
        type="button"
        onClick={tab.onClick}
        title={isExpanded ? undefined : tab.label}
        aria-label={tab.label}
        className={desktopClass}
      >
        {content}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#141416] flex flex-col">
      {/* Barra superior oscura estilo Quantro */}
      <header className="h-20 bg-[#141416] px-4 sm:px-7 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-6">
          <Logo size="md" variant="light" />

          <div className="hidden md:flex items-center gap-2.5 bg-[#202023] border border-white/10 rounded-full px-4 py-2 text-[13px] text-zinc-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Panel CarGoo · Huamanga</span>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* Crédito en barra superior */}
          <Link
            href="/wallet"
            title="Ir a Billetera"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#202023] border border-white/10 hover:border-amber-500/40 text-[14px] font-semibold text-white transition-all duration-200"
          >
            <Wallet className="w-4 h-4 text-amber-400" />
            <span>S/ {(user.saldoDisponible ?? 0).toFixed(2)}</span>
          </Link>

          {/* Usuario: Foto, Nombre y Rol */}
          <div className="flex items-center gap-3 pl-3 border-l border-white/10">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName || user.email}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400/40 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 font-bold flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
            )}

            <div className="hidden sm:flex flex-col leading-tight">
              <span className="text-[14px] font-semibold text-white max-w-[160px] truncate">
                {user.fullName || user.email}
              </span>
              <span className="text-[11px] font-medium text-zinc-400">
                {roleLabel}
              </span>
            </div>
          </div>

          {/* Botón Cerrar sesión en barra superior */}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            title="Cerrar sesión"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#202023] border border-white/10 hover:bg-red-500/15 hover:border-red-500/30 hover:text-red-300 text-[13px] font-semibold text-zinc-300 transition-all duration-200 cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">
              {isSigningOut ? "Saliendo..." : "Cerrar sesión"}
            </span>
          </button>
        </div>
      </header>

      {/* Cuerpo: Barra vertical izquierda oscura + Lienzo claro redondeado con aire */}
      <div className="flex-1 flex">
        <aside
          className={`hidden lg:flex shrink-0 bg-[#141416] text-white flex-col justify-between py-4 sticky top-20 h-[calc(100vh-5rem)] transition-all duration-300 ${
            isExpanded ? "w-[238px] px-4" : "w-[78px] items-center px-2"
          }`}
        >
          <div className="space-y-4 w-full">
            {/* Botón colapsar / expandir */}
            <div
              className={`flex ${
                isExpanded ? "justify-between items-center px-2" : "justify-center"
              } pb-2`}
            >
              {isExpanded && (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Menú
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? "Achicar menú" : "Expandir menú"}
                aria-label={isExpanded ? "Achicar menú" : "Expandir menú"}
                className="w-8 h-8 rounded-full bg-[#202023] hover:bg-[#2c2c30] border border-white/10 text-zinc-300 flex items-center justify-center transition cursor-pointer"
              >
                {isExpanded ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>

            <nav
              className={`flex flex-col gap-1.5 ${
                isExpanded ? "items-stretch" : "items-center"
              }`}
            >
              {tabs.map((tab) => renderSidebarItem(tab, false))}

              <Link
                href="/wallet"
                title={isExpanded ? undefined : "Billetera"}
                aria-label="Billetera"
                className={
                  isExpanded
                    ? `w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[14px] font-semibold transition-all duration-200 ${
                        isWalletActive
                          ? "bg-[#242427] text-amber-400 border border-amber-500/20 shadow-sm"
                          : "text-zinc-400 hover:text-white hover:bg-white/5"
                      }`
                    : `w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-300 relative group ${
                        isWalletActive
                          ? "bg-[#242427] text-amber-400 border border-amber-500/25 shadow-sm"
                          : "text-zinc-400 hover:text-white hover:bg-white/5"
                      }`
                }
              >
                <Wallet className="w-5 h-5 shrink-0" />
                {isExpanded ? (
                  <span>Billetera</span>
                ) : (
                  <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap bg-[#242427] text-white text-xs font-semibold px-3.5 py-1.5 rounded-full opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200 border border-white/10 shadow-lg">
                    Billetera
                  </span>
                )}
              </Link>
            </nav>
          </div>

          {/* Tarjeta inferior de acciones estilo Quantro */}
          <div className="w-full pt-4">
            {isExpanded ? (
              <div className="bg-[#1d1d20] border border-white/10 rounded-3xl p-4 space-y-3">
                <div>
                  <p className="text-[13px] font-bold text-white">Explorar inicio</p>
                  <p className="text-[12px] text-zinc-400 mt-0.5 leading-snug">
                    Vuelve a la vista principal pública cuando quieras.
                  </p>
                </div>

                <Link
                  href="/"
                  className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-bold text-[13px] shadow-md shadow-orange-500/20 transition-all"
                >
                  <Home className="w-4 h-4" />
                  <span>Volver al inicio</span>
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="flex items-center justify-center gap-2 w-full py-2 px-4 rounded-full text-[13px] font-semibold text-zinc-400 hover:text-red-300 hover:bg-white/5 transition cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isSigningOut ? "Saliendo..." : "Cerrar sesión"}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5 pt-3 border-t border-white/10">
                <Link
                  href="/"
                  title="Volver al inicio"
                  aria-label="Volver al inicio"
                  className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center shadow-md shadow-orange-500/20 hover:scale-105 transition relative group"
                >
                  <Home className="w-5 h-5" />
                  <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap bg-[#242427] text-white text-xs font-semibold px-3.5 py-1.5 rounded-full opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200 border border-white/10 shadow-lg">
                    Volver al inicio
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="w-11 h-11 rounded-2xl text-zinc-400 hover:text-red-300 hover:bg-white/5 flex items-center justify-center transition cursor-pointer disabled:opacity-50 relative group"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="pointer-events-none absolute left-14 z-50 whitespace-nowrap bg-[#242427] text-white text-xs font-semibold px-3.5 py-1.5 rounded-full opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200 border border-white/10 shadow-lg">
                    Cerrar sesión
                  </span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Lienzo interior redondeado, amplio y con respiro */}
        <div className="flex-1 min-w-0 bg-[#f5f5f7] lg:rounded-tl-[28px] pb-20 lg:pb-10 overflow-x-hidden">
          {children}
        </div>
      </div>

      {/* Barra inferior móvil */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#141416] text-white border-t border-white/10 flex items-center justify-around px-2">
        {tabs.map((tab) => renderSidebarItem(tab, true))}
        <Link
          href="/wallet"
          title="Billetera"
          aria-label="Billetera"
          className={`w-11 h-11 rounded-2xl flex items-center justify-center transition ${
            isWalletActive
              ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Wallet className="w-5 h-5" />
        </Link>
        <Link
          href="/"
          title="Volver al inicio"
          aria-label="Volver al inicio"
          className="w-11 h-11 rounded-2xl flex items-center justify-center text-amber-400 hover:bg-white/5 transition"
        >
          <Home className="w-5 h-5" />
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={isSigningOut}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="w-11 h-11 rounded-2xl flex items-center justify-center text-zinc-400 hover:text-red-300 transition"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </nav>
    </div>
  );
}
