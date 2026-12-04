"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { UserRole } from "@/types/auth";
import {
  IMAGE_ACCEPT_ATTRIBUTE,
  formatFileSize,
  validatePhotoFileClient,
} from "@/lib/photos/validation";
import { uploadFormDataWithProgress } from "@/lib/photos/uploadClient";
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
  Camera,
  Trash2,
} from "lucide-react";

export default function RegisterForm() {
  const router = useRouter();
  const { user, isLoading: authLoading, refreshProfile, updateAvatar } = useAuth();
  const isConfigured = isSupabaseConfigured();

  // Estados del formulario
  const [role, setRole] = useState<UserRole>("cliente");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Fotografía de perfil opcional para transportistas
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (avatarInputRef.current) avatarInputRef.current.value = "";

    const check = validatePhotoFileClient(file);
    if (!check.valid) {
      setErrors((prev) => ({ ...prev, avatar: check.error }));
      return;
    }

    setErrors((prev) => ({ ...prev, avatar: "" }));
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearAvatar = () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  };

  // Estados de control y feedback
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isConfirmationPending, setIsConfirmationPending] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoUploadWarning, setPhotoUploadWarning] = useState<string | null>(null);

  // Guard de ruta pública: si ya existe sesión activa, redirigir a su panel principal
  useEffect(() => {
    if (!authLoading && user && !isSuccess) {
      const targetPath = user.role === "transportista" ? "/carrier/vehicle" : "/quote";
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
          // Si seleccionó fotografía de perfil como transportista, subirla usando el token recién emitido
          let uploadFailedMsg: string | null = null;
          if (role === "transportista" && avatarFile) {
            try {
              const photoForm = new FormData();
              photoForm.append("file", avatarFile);
              const uploadRes = await uploadFormDataWithProgress<{
                avatarPath: string | null;
                avatarUrl: string | null;
              }>(
                "/api/photos/carrier",
                "POST",
                photoForm,
                undefined,
                {
                  Authorization: `Bearer ${data.session.access_token}`,
                }
              );
              updateAvatar(uploadRes.avatarPath, uploadRes.avatarUrl);
              await refreshProfile();
            } catch (uploadErr: unknown) {
              uploadFailedMsg =
                uploadErr instanceof Error
                  ? uploadErr.message
                  : "No se pudo guardar la fotografía de perfil durante el registro.";
              setPhotoUploadWarning(
                `Tu cuenta fue creada, pero no se pudo subir la fotografía (${uploadFailedMsg}). Podrás subirla desde tu perfil.`
              );
            }
          }

          setIsSuccess(true);
          // Redirigir según el rol especificado con recarga para sincronizar cookies en proxy.ts
          const targetPath = role === "cliente" ? "/quote" : "/carrier/vehicle";
          setTimeout(() => {
            window.location.assign(targetPath);
          }, uploadFailedMsg ? 2200 : 300);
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
      <div className="w-full max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="inline-block animate-spin rounded-full h-7 w-7 border-4 border-slate-200 border-t-[#0F2449] mb-3" />
        <p className="text-sm font-bold text-[#0F2449]">Ya tienes una sesión activa</p>
        <p className="text-xs text-slate-500 mt-1">Redirigiendo a tu panel...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
      {/* Encabezado */}
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-black text-[#0F2449]">Crear Cuenta</h1>
        <p className="text-sm text-slate-500 mt-1">
          Únete a la red de transporte y mudanzas de Huamanga
        </p>
      </div>

      {/* Alerta si Supabase aún no está conectado */}
      {!isConfigured && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Aviso de Entorno Local</p>
            <p className="mt-0.5 text-amber-800">
              Supabase no cuenta con credenciales activas en <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">.env.local</code>. El formulario valida los datos localmente, pero requerirá la conexión real para persistir el usuario en PostgreSQL.
            </p>
          </div>
        </div>
      )}

      {/* Alerta de Error de Servidor o Validación */}
      {serverError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">{serverError}</p>
        </div>
      )}

      {/* Mensaje de Éxito con Sesión Inmediata (Criterio E1) */}
      {isSuccess && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold">¡Cuenta registrada con éxito!</p>
            <p className="text-xs text-emerald-700">
              Redirigiendo a tu panel como {role === "cliente" ? "Cliente" : "Transportista"}...
            </p>
          </div>
        </div>
      )}

      {photoUploadWarning && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">{photoUploadWarning}</p>
        </div>
      )}

      {/* Mensaje si la confirmación por correo está habilitada en Supabase */}
      {isConfirmationPending && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm flex items-start gap-3">
          <Mail className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="font-bold">Registro recibido — Verificación de correo requerida</p>
            <p className="text-xs text-blue-800 leading-relaxed">
              Hemos enviado un enlace de confirmación a tu correo <strong>{email}</strong>. Por favor revísalo para activar tu cuenta antes de iniciar sesión.
            </p>
            <p className="text-[11px] text-blue-600">
              *(Tip local: Si deseas iniciar sesión sin confirmar correos en desarrollo, desactiva la casilla &quot;Confirm email&quot; en el panel de Supabase).*
            </p>
            <Link
              href="/login"
              className="inline-block mt-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
            >
              Ir a Iniciar Sesión
            </Link>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Selector de Rol */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Selecciona tu tipo de cuenta
          </label>
          <div className="grid grid-cols-2 gap-3">
            {/* Opción Cliente */}
            <button
              type="button"
              onClick={() => setRole("cliente")}
              className={`p-3.5 rounded-xl border-2 text-left flex flex-col justify-between transition-all ${
                role === "cliente"
                  ? "border-[#2563EB] bg-blue-50/50 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 bg-white"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`p-2 rounded-lg ${role === "cliente" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                  <Package className="w-5 h-5" />
                </span>
                <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${role === "cliente" ? "border-blue-600" : "border-slate-300"}`}>
                  {role === "cliente" && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                </span>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Soy Cliente</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Quiero enviar carga o mudarme</p>
              </div>
            </button>

            {/* Opción Transportista */}
            <button
              type="button"
              onClick={() => setRole("transportista")}
              className={`p-3.5 rounded-xl border-2 text-left flex flex-col justify-between transition-all ${
                role === "transportista"
                  ? "border-[#F97316] bg-orange-50/40 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 bg-white"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`p-2 rounded-lg ${role === "transportista" ? "bg-[#F97316] text-white" : "bg-slate-100 text-slate-600"}`}>
                  <Truck className="w-5 h-5" />
                </span>
                <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${role === "transportista" ? "border-[#F97316]" : "border-slate-300"}`}>
                  {role === "transportista" && <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />}
                </span>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Soy Transportista</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Tengo un vehículo de carga</p>
              </div>
            </button>
          </div>
        </div>

        {/* Nombre Completo */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Nombre completo *
          </label>
          <div className="relative">
            <User className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              className={`w-full pl-11 pr-4 py-3 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                errors.fullName
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
              }`}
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
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Teléfono de contacto (Huamanga / Perú) *
          </label>
          <div className="relative">
            <Phone className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              className={`w-full pl-11 pr-4 py-3 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                errors.phone
                  ? "border-red-400 bg-red-50/30 focus:border-red-500"
                  : "border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
              }`}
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
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Correo electrónico *
          </label>
          <div className="relative">
            <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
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
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Contraseña *
          </label>
          <div className="relative">
            <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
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

        {/* Fotografía de perfil opcional para Transportista */}
        {role === "transportista" && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Fotografía de perfil (Opcional)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  JPG, JPEG, PNG o WEBP • Máximo 5 MB
                </p>
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept={IMAGE_ACCEPT_ATTRIBUTE}
                onChange={handleAvatarSelect}
                disabled={isSubmitting}
                className="hidden"
              />
            </div>

            <div className="flex items-center gap-4">
              {avatarPreviewUrl ? (
                <img
                  src={avatarPreviewUrl}
                  alt="Vista previa de perfil"
                  className="w-16 h-16 rounded-xl object-cover border border-slate-300 bg-white shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-orange-100 text-orange-600 border border-orange-200 flex items-center justify-center shrink-0">
                  <User className="w-7 h-7" />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-2">
                {avatarFile && (
                  <p className="text-xs font-semibold text-slate-700 truncate">
                    {avatarFile.name} ({formatFileSize(avatarFile.size)})
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2449] hover:bg-[#1E3A8A] text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{avatarFile ? "Cambiar fotografía" : "Subir fotografía"}</span>
                  </button>
                  {avatarFile && (
                    <button
                      type="button"
                      onClick={handleClearAvatar}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {errors.avatar && (
              <p className="text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.avatar}</span>
              </p>
            )}
          </div>
        )}

        {/* Botón de Registro */}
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
            <span>Creando cuenta...</span>
          ) : (
            <>
              <span>Registrarme como {role === "cliente" ? "Cliente" : "Transportista"}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Enlace para Iniciar Sesión */}
        <div className="text-center pt-2 text-xs text-slate-600">
          ¿Ya tienes una cuenta registrada?{" "}
          <Link href="/login" className="font-bold text-blue-600 hover:text-blue-700 underline">
            Inicia sesión aquí
          </Link>
        </div>
      </form>
    </div>
  );
}
