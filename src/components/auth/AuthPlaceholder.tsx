"use client";

// HU-01: Componente base para Acceso y Registro Web
export default function AuthPlaceholder({ mode }: { mode: "login" | "register" }) {
  return (
    <div className="rounded-xl border border-zinc-200 p-6 bg-white shadow-sm max-w-md w-full">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-zinc-900">
          {mode === "login" ? "Iniciar Sesión" : "Crear Cuenta"}
        </h2>
        <p className="text-sm text-zinc-500 mt-1">
          {mode === "login"
            ? "Accede con tus credenciales de CarGoo Huamanga"
            : "Regístrate como cliente o transportista local"}
        </p>
      </div>

      <div className="bg-zinc-50 border border-dashed border-zinc-300 rounded-lg p-4 text-center text-xs text-zinc-500">
        [HU-01: Módulo de Autenticación Supabase - Pendiente de implementación]
      </div>
    </div>
  );
}
