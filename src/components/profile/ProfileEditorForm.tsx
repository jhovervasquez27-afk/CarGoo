"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import CarrierAvatarManager from "@/components/photos/CarrierAvatarManager";
import {
  CheckCircle2,
  AlertCircle,
  Lock,
  User,
  Phone,
  Loader2,
  LogOut,
} from "lucide-react";

export default function ProfileEditorForm() {
  const { user, refreshProfile, updateAvatar, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  if (!user) return null;

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    await signOut();
    window.location.assign("/login");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 3) {
      setProfileFeedback({
        type: "error",
        text: "El nombre completo debe tener al menos 3 caracteres.",
      });
      return;
    }

    if (trimmedPhone && !/^\d{9}$/.test(trimmedPhone)) {
      setProfileFeedback({
        type: "error",
        text: "El número de celular debe tener 9 dígitos.",
      });
      return;
    }

    setProfileSaving(true);
    try {
      const { error: dbError } = await supabase
        .from("usuarios")
        .update({
          full_name: trimmedName,
          phone: trimmedPhone || null,
        })
        .eq("id", user.id);

      if (dbError) throw dbError;

      await supabase.auth.updateUser({
        data: {
          full_name: trimmedName,
          phone: trimmedPhone || null,
        },
      });

      await refreshProfile();
      setProfileFeedback({
        type: "ok",
        text: "Datos de perfil actualizados correctamente.",
      });
    } catch (err: unknown) {
      setProfileFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "No se pudieron guardar los cambios del perfil.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: "error",
        text: "La nueva contraseña debe tener al menos 6 caracteres.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Las contraseñas no coinciden.",
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "ok",
        text: "Contraseña actualizada correctamente.",
      });
    } catch (err: unknown) {
      setPasswordFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "No se pudo actualizar la contraseña.",
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* 1. Foto de perfil en card translúcida redondeada */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
        <CarrierAvatarManager
          fullName={user.fullName || user.email}
          avatarUrl={user.avatarUrl}
          onAvatarUpdated={async (newUrl, newPath) => {
            updateAvatar(newPath ?? null, newUrl);
            await refreshProfile();
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
        {/* 2. Datos personales */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </span>
            <h2 className="text-[20px] font-bold text-zinc-900">
              Datos personales
            </h2>
          </div>

          {profileFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-sm font-semibold flex items-center gap-2 ${
                profileFeedback.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {profileFeedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              )}
              <span>{profileFeedback.text}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Correo electrónico
            </label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7] text-zinc-500 text-[15px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Nombre completo
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre completo"
                className="w-full pl-10 pr-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 focus:bg-white focus:border-zinc-900 outline-none text-[15px] text-zinc-900 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Número de celular
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="999888777"
                maxLength={9}
                className="w-full pl-10 pr-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 focus:bg-white focus:border-zinc-900 outline-none text-[15px] text-zinc-900 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSaving}
            className="inline-flex items-center gap-2 bg-[#171717] hover:bg-amber-500 hover:text-zinc-950 text-white text-[14px] font-bold px-6 py-3 rounded-full shadow-md shadow-black/10 transition cursor-pointer disabled:opacity-50"
          >
            {profileSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{profileSaving ? "Guardando..." : "Guardar cambios"}</span>
          </button>
        </form>

        {/* 3. Seguridad y Contraseña */}
        <form
          onSubmit={handleUpdatePassword}
          className="bg-white/95 backdrop-blur-md rounded-3xl border border-black/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </span>
            <h2 className="text-[20px] font-bold text-zinc-900">
              Cambiar contraseña
            </h2>
          </div>

          {passwordFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-sm font-semibold flex items-center gap-2 ${
                passwordFeedback.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {passwordFeedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              )}
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Nueva contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full pl-10 pr-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 focus:bg-white focus:border-zinc-900 outline-none text-[15px] text-zinc-900 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Confirmar contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la nueva contraseña"
                className="w-full pl-10 pr-4 py-3 rounded-2xl border border-zinc-200 bg-[#f5f5f7]/60 focus:bg-white focus:border-zinc-900 outline-none text-[15px] text-zinc-900 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={passwordSaving}
            className="inline-flex items-center gap-2 bg-[#f5f5f7] hover:bg-[#171717] text-zinc-900 hover:text-white text-[14px] font-bold px-6 py-3 rounded-full border border-black/10 transition cursor-pointer disabled:opacity-50"
          >
            {passwordSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {passwordSaving ? "Actualizando..." : "Actualizar contraseña"}
            </span>
          </button>
        </form>
      </div>

      {/* 4. Cerrar sesión — Card Oscura elegante */}
      <div className="bg-[#171717] text-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-bold">Sesión de cuenta</h2>
          <p className="text-[14px] text-zinc-400 mt-1">
            Cierra tu sesión de forma segura en este dispositivo.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={isSigningOut}
          className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 text-[14px] font-bold px-6 py-3 rounded-full shadow-lg shadow-orange-500/20 transition cursor-pointer disabled:opacity-50 shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>{isSigningOut ? "Cerrando sesión..." : "Cerrar sesión"}</span>
        </button>
      </div>
    </div>
  );
}
