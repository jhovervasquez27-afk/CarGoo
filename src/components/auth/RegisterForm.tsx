"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { UserRole } from "@/types/auth";
import {
  Package,
  Truck,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";

export default function RegisterForm() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const isConfigured = isSupabaseConfigured();

  // Estados del formulario
  const [role, setRole] = useState<UserRole>("cliente");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Estados de control y feedback
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isConfirmationPending, setIsConfirmationPending] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get("role");
    if (roleParam === "transportista" || roleParam === "cliente") {
      Promise.resolve().then(() => setRole(roleParam));
    }
  }, []);

  // Guard de ruta pública: si ya existe sesión activa, redirigir a su panel principal
  useEffect(() => {
    if (!authLoading && user && !isSuccess) {
      const targetPath = user.role === "transportista" ? "/carrier/vehicle" : "/panel/cliente";
      router.replace(targetPath);
    }
  }, [authLoading, user, isSuccess, router]);

  // Validación de campos (Criterio E2)
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      newErrors.fullName = "El nombre completo es obligatorio.";
    } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/.test(fullName.trim())) {
      newErrors.fullName = "El nombre completo solo puede contener letras y espacios.";
    } else if (!/^[A-ZÁÉÍÓÚÜÑ]/.test(fullName.trim())) {
      newErrors.fullName = "El nombre completo debe iniciar con mayúscula.";
    } else if (fullName.trim().length < 3) {
      newErrors.fullName = "El nombre debe tener al menos 3 caracteres.";
    }

    if (!phone.trim()) {
      newErrors.phone = "El número de teléfono es obligatorio.";
    } else if (!/^9\d{8}$/.test(phone.trim())) {
      newErrors.phone = "El número celular peruano debe iniciar con 9 y tener exactamente 9 dígitos.";
    }

    if (!email.trim()) {
      newErrors.email = "El correo electrónico es obligatorio.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Ingresa un correo electrónico con formato válido.";
    }

    if (!password) {
      newErrors.password = "La contraseña es obligatoria.";
    } else if (password.length < 6) {
      newErrors.password = "La contraseña debe tener un mínimo de 6 caracteres.";
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = "Confirma tu contraseña.";
    } else if (confirmPassword !== password) {
      newErrors.confirmPassword = "Las contraseñas no coinciden.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    // 1. Validar campos obligatorios en el cliente (Criterio E2)
    if (!validateForm()) {
      return;
    }

    // 2. Verificar configuración de Supabase
    if (!isConfigured) {
      setServerError(
        "Configuración de Supabase pendiente: Las credenciales reales no han sido añadidas en .env.local (NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). Por seguridad no se simularán usuarios ficticios."
      );
      return;
    }

    setIsSubmitting(true);

    try {
      // 3. Ejecutar registro en Supabase Auth con metadatos para el trigger
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            role: role,
          },
        },
      });

      if (error) {
        if (error.message.includes("User already registered") || error.status === 422) {
          setServerError("Este correo electrónico ya se encuentra registrado. Intenta iniciar sesión.");
        } else if (error.message.includes("rate limit") || error.status === 429) {
          setServerError("Límite de solicitudes alcanzado en Supabase. Espera unos momentos antes de reintentar.");
        } else if (error.message.includes("Password")) {
          setServerError("La contraseña no cumple con los requisitos mínimos de seguridad.");
        } else {
          setServerError(`Error al registrar usuario: ${error.message}`);
        }
        setIsSubmitting(false);
        return;
      }

      if (data?.user) {
        // Si Supabase tiene activa la confirmación de correo, session será null
        if (!data.session) {
          setIsConfirmationPending(true);
        } else {
          setIsSuccess(true);
          // Redirigir según el rol especificado con recarga para sincronizar cookies en proxy.ts
          const targetPath = role === "cliente" ? "/panel/cliente" : "/carrier/vehicle";
          setTimeout(() => {
            window.location.assign(targetPath);
          }, 400);
        }
      }
    } catch (err: unknown) {
      setServerError(
        err instanceof Error ? err.message : "Ocurrió un error inesperado al conectar con el servidor."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!authLoading && user && !isSuccess) {
    return (
      <div className="w-full max-w-md mx-auto bg-white rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.06)] p-8 text-center">
        <div className="inline-block animate-spin rounded-full h-7 w-7 border-4 border-zinc-200 border-t-amber-500 mb-3" />
        <p className="text-sm font-bold text-zinc-900">Ya tienes una sesión activa</p>
        <p className="text-xs text-zinc-500 mt-1">Redirigiendo a tu panel...</p>
      </div>
    );
  }

  const inputClass = (field: string) =>
    `w-full pl-11 pr-4 py-3 rounded-2xl border text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none transition-colors ${
      errors[field]
        ? "border-red-400 bg-red-50/30 focus:border-red-500"
        : "border-black/10 bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
    }`;

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.06)] p-6 sm:p-8">
      {/* Encabezado */}
      <div className="text-center mb-7">
        <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-600 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full mb-3">
          Cuenta CarGoo
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-900">
          Crear Cuenta
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Únete a la red de transporte de Huamanga
        </p>
      </div>

      {/* Alerta si Supabase aún no está conectado */}
      {!isConfigured && (
        <div className="mb-5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Aviso de Entorno Local</p>
            <p className="mt-0.5 text-amber-800">
              Supabase no cuenta con credenciales activas en{" "}
              <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">.env.local</code>. El
              formulario valida los datos localmente, pero requerirá la conexión real para
              persistir el usuario en PostgreSQL.
            </p>
          </div>
        </div>
      )}

      {/* Alerta de Error de Servidor o Validación */}
      {serverError && (
        <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">{serverError}</p>
        </div>
      )}

      {/* Mensaje de Éxito con Sesión Inmediata (Criterio E1) */}
      {isSuccess && (
        <div className="mb-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold">¡Cuenta registrada con éxito!</p>
            <p className="text-xs text-emerald-700">
              Redirigiendo a tu panel como {role === "cliente" ? "Cliente" : "Transportista"}...
            </p>
          </div>
        </div>
      )}

      {/* Mensaje si la confirmación por correo está habilitada en Supabase */}
      {isConfirmationPending && (
          <div className="mb-5 p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm flex items-start gap-3">
            <Mail className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="font-bold">Cuenta creada. Confirma tu correo para continuar</p>
              <p className="text-xs text-blue-800 leading-relaxed">
                Te enviamos un enlace de confirmación a{" "}
                <strong className="font-bold">{email}</strong>. Debes abrir ese correo y
                confirmar tu cuenta antes de iniciar sesión en CarGoo.
              </p>
              <p className="text-xs text-blue-800 leading-relaxed">
                Si no encuentras el mensaje, revisa tu carpeta de spam, promociones o correo
                no deseado.
              </p>
              <Link
                  href="/login"
                  className="inline-block mt-1 px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
              >
                Ir a iniciar sesión
              </Link>
            </div>
          </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Selector de Rol — simple y conciso */}
        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-2">
            Tipo de cuenta
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole("cliente")}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border text-sm font-bold transition-all ${
                role === "cliente"
                  ? "border-amber-500 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-md shadow-orange-500/20"
                  : "border-black/10 bg-white text-zinc-600 hover:border-amber-400/60 hover:text-zinc-900"
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Cliente</span>
            </button>

            <button
              type="button"
              onClick={() => setRole("transportista")}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border text-sm font-bold transition-all ${
                role === "transportista"
                  ? "border-amber-500 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-md shadow-orange-500/20"
                  : "border-black/10 bg-white text-zinc-600 hover:border-amber-400/60 hover:text-zinc-900"
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Transportista</span>
            </button>
          </div>
        </div>

        {/* Nombre Completo */}
        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
            Nombre completo *
          </label>
          <div className="relative">
            <User className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={fullName}
              onChange={(e) => {
                const onlyLetters = e.target.value
                  .replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, "")
                  .replace(/^\s+/, "")
                  .replace(/(^|\s)([a-záéíóúüñ])/g, (_, sep, char) => sep + char.toUpperCase());
                setFullName(onlyLetters);
                if (errors.fullName) {
                  setErrors((prev) => ({ ...prev, fullName: "" }));
                }
              }}
              placeholder="Ej. Juan Pérez Quispe"
              className={inputClass("fullName")}
            />
          </div>
          {errors.fullName && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              {errors.fullName}
            </p>
          )}
        </div>

        {/* Teléfono */}
        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
            Teléfono *
          </label>
          <div className="relative">
            <Phone className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={9}
              value={phone}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
                if (digits.length > 0 && !digits.startsWith("9")) {
                  setErrors((prev) => ({
                    ...prev,
                    phone: "El número telefónico en Perú debe iniciar obligatoriamente con 9.",
                  }));
                  return;
                }
                setPhone(digits);
                if (errors.phone) {
                  setErrors((prev) => ({ ...prev, phone: "" }));
                }
              }}
              placeholder="987654321"
              className={inputClass("phone")}
            />
          </div>
          {errors.phone && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              {errors.phone}
            </p>
          )}
        </div>

        {/* Correo Electrónico */}
        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
            Correo electrónico *
          </label>
          <div className="relative">
            <Mail className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) {
                  setErrors((prev) => ({ ...prev, email: "" }));
                }
              }}
              placeholder="correo@ejemplo.com"
              className={inputClass("email")}
            />
          </div>
          {errors.email && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.email}
              </p>
          )}

          <p className="mt-2 text-[11px] leading-relaxed text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            Usaremos este correo para enviarte el enlace de confirmación. Después de crear
            tu cuenta, revisa tu bandeja de entrada o spam para activarla.
          </p>
        </div>


        {/* Contraseña */}
        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
            Contraseña *
          </label>
          <div className="relative">
            <Lock className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) {
                  setErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              placeholder="Mínimo 6 caracteres"
              className={`w-full pl-11 pr-11 py-3 rounded-2xl border text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none transition-colors ${
                errors.password
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-black/10 bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition"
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

        {/* Confirmar Contraseña */}
        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
            Confirmar contraseña *
          </label>
          <div className="relative">
            <Lock className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: "" }));
                }
              }}
              placeholder="Repite tu contraseña"
              className={`w-full pl-11 pr-11 py-3 rounded-2xl border text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none transition-colors ${
                errors.confirmPassword
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-black/10 bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition"
              aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              {errors.confirmPassword}
            </p>
          )}
        </div>

        {/* Botón de Registro */}
        <button
          type="submit"
          disabled={isSubmitting || isSuccess}
          className={`w-full py-3.5 px-4 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition shadow-md ${
            isSubmitting || isSuccess
              ? "bg-zinc-400 text-white cursor-not-allowed"
              : "bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 hover:from-amber-300 hover:to-orange-400 shadow-orange-500/20 active:scale-[0.99]"
          }`}
        >
          {isSubmitting ? (
            <span>Creando cuenta...</span>
          ) : (
            <>
              <span>Registrarme como {role === "cliente" ? "Cliente" : "Transportista"}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Enlace para Iniciar Sesión */}
        <div className="text-center pt-2 text-xs text-zinc-600">
          ¿Ya tienes una cuenta registrada?{" "}
          <Link href="/login" className="font-bold text-amber-600 hover:text-amber-700 underline">
            Inicia sesión aquí
          </Link>
        </div>
      </form>
    </div>
  );
}
