"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";

export default function LoginForm() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const isConfigured = isSupabaseConfigured();

  // Estados del formulario
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Estados de feedback
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Guard de ruta pública: si ya existe sesión activa, redirigir a su panel principal
  useEffect(() => {
    if (!authLoading && user && !isSuccess) {
      const targetPath =
        user.role === "transportista" ? "/carrier/requests" : "/panel/cliente";
      router.replace(targetPath);
    }
  }, [authLoading, user, isSuccess, router]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!email.trim()) {
      newErrors.email = "El correo electrónico es obligatorio.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Ingresa un correo electrónico válido.";
    }

    if (!password) {
      newErrors.password = "La contraseña es obligatoria.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    // 1. Validar campos
    if (!validateForm()) {
      return;
    }

    // 2. Comprobar configuración de Supabase
    if (!isConfigured) {
      setServerError(
        "Configuración de Supabase pendiente: Agrega tus credenciales en el archivo .env.local (NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) para autenticar contra la base de datos real."
      );
      return;
    }

    setIsSubmitting(true);

    try {
      // 3. Autenticación con Supabase Auth
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        if (error.message.includes("Invalid login credentials") || error.status === 400) {
          setServerError("Correo electrónico o contraseña incorrectos. Por favor, verifica tus datos.");
        } else {
          setServerError(`Error al iniciar sesión: ${error.message}`);
        }
        setIsSubmitting(false);
        return;
      }

      if (data?.user) {
        setIsSuccess(true);

        // Determinar rol y redirigir con recarga completa para sincronizar cookies en proxy.ts
        const role = data.user.user_metadata?.role || "cliente";
        const targetPath =
          role === "transportista" ? "/carrier/requests" : "/panel/cliente";

        setTimeout(() => {
          window.location.assign(targetPath);
        }, 300);
      }
    } catch (err: unknown) {
      setServerError(
        err instanceof Error ? err.message : "Ocurrió un error inesperado al iniciar sesión."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!authLoading && user && !isSuccess) {
    return (
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="inline-block animate-spin rounded-full h-7 w-7 border-4 border-slate-200 border-t-[#0F2449] mb-3" />
        <p className="text-sm font-bold text-[#0F2449]">Ya tienes una sesión activa</p>
        <p className="text-xs text-slate-500 mt-1">Redirigiendo a tu panel...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
      {/* Encabezado */}
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-black text-[#0F2449]">Iniciar Sesión</h1>
        <p className="text-sm text-slate-500 mt-1">
          Ingresa a tu cuenta de CarGoo Huamanga
        </p>
      </div>

      {/* Alerta de Configuración */}
      {!isConfigured && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Aviso de Entorno Local</p>
            <p className="mt-0.5 text-amber-800">
              Supabase no cuenta con credenciales activas en <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">.env.local</code>. El formulario valida campos localmente pero requerirá la conexión real para autenticar la sesión.
            </p>
          </div>
        </div>
      )}

      {/* Alerta de Error */}
      {serverError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">{serverError}</p>
        </div>
      )}

      {/* Alerta de Éxito */}
      {isSuccess && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold">¡Bienvenido de nuevo!</p>
            <p className="text-xs text-emerald-700">Accediendo a la plataforma...</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Correo Electrónico */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Correo electrónico *
          </label>
          <div className="relative">
            <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu-correo@ejemplo.com"
              className={`w-full pl-11 pr-4 py-3 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                errors.email
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
              }`}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              {errors.email}
            </p>
          )}
        </div>

        {/* Contraseña */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Contraseña *
            </label>
          </div>
          <div className="relative">
            <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa tu contraseña"
              className={`w-full pl-11 pr-11 py-3 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                errors.password
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
              aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              {errors.password}
            </p>
          )}
        </div>

        {/* Botón de Iniciar Sesión */}
        <button
          type="submit"
          disabled={isSubmitting || isSuccess}
          className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition shadow-md ${
            isSubmitting || isSuccess
              ? "bg-slate-400 cursor-not-allowed"
              : "bg-[#0F2449] hover:bg-[#1E3A8A] active:scale-[0.99]"
          }`}
        >
          {isSubmitting ? (
            <span>Ingresando...</span>
          ) : (
            <>
              <span>Iniciar Sesión</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Enlace de Registro */}
        <div className="text-center pt-2 text-xs text-slate-600">
          ¿Aún no tienes una cuenta en CarGoo?{" "}
          <Link href="/register" className="font-bold text-blue-600 hover:text-blue-700 underline">
            Regístrate gratis
          </Link>
        </div>
      </form>
    </div>
  );
}
