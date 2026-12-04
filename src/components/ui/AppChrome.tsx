"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/ui/Navbar";
import Logo from "@/components/ui/Logo";

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoading } = useAuth();

  const isPanelRoute =
    pathname.startsWith("/panel") ||
    pathname.startsWith("/carrier/requests") ||
    pathname.startsWith("/requests") ||
    pathname.startsWith("/wallet");

  // Ocultar Navbar y Footer públicos cuando está dentro de su panel aparte con sesión activa
  const hidePublicChrome = !isLoading && !!user && isPanelRoute;

  if (hidePublicChrome) {
    return <main className="flex-1 min-h-screen">{children}</main>;
  }

  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <footer className="bg-[#141416] text-white py-16 sm:py-20 border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-6 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-10 pb-12 border-b border-white/10">
            <div>
              <Logo size="lg" variant="light" />
            </div>

            <nav className="flex flex-wrap gap-8 text-[16px] sm:text-[18px] text-zinc-400">
              <Link href="/quote" className="hover:text-amber-400 transition">
                Cotizar
              </Link>
              <Link href="/carrier/vehicle" className="hover:text-amber-400 transition">
                Transportistas
              </Link>
              <Link href="/login" className="hover:text-amber-400 transition">
                Ingresar
              </Link>
              <Link href="/register" className="hover:text-amber-400 transition">
                Registrarse
              </Link>
            </nav>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[15px] text-zinc-500">
            <p>© 2026 CarGoo — Huamanga, Ayacucho.</p>
            <p>San Juan Bautista · Carmen Alto · Jesús Nazareno · Andrés Avelino Cáceres</p>
          </div>
        </div>
      </footer>
    </>
  );
}
