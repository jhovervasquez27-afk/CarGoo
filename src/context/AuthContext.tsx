"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { UserProfile, UserRole } from "@/types/auth";
import { AVATAR_BUCKET, getStoragePublicUrl } from "@/lib/photos/validation";

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  isConfigured: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateAvatar: (avatarPath: string | null, avatarUrl: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const isConfigured = isSupabaseConfigured();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isConfigured);

  const fetchProfile = async (userId: string, email: string, metadataRole?: string, metadataName?: string) => {
    try {
      // Intentar leer de la tabla public.usuarios
      const { data, error } = await supabase
        .from("usuarios")
        .select("*")
        .eq("id", userId)
        .single();

      if (data && !error) {
        const avatarPath = (data.avatar_path as string | null) || null;
        setUser({
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          phone: data.phone || undefined,
          role: (data.role as UserRole) || "cliente",
          avatarPath,
          avatarUrl: getStoragePublicUrl(AVATAR_BUCKET, avatarPath),
          saldoDisponible: Number(data.saldo_disponible ?? 0),
          saldoRetenido: Number(data.saldo_retenido ?? 0),
          createdAt: data.created_at,
        });
      } else {
        setUser({
          id: userId,
          email: email,
          fullName: metadataName || email.split("@")[0],
          role: (metadataRole as UserRole) || "cliente",
          saldoDisponible: 0,
          saldoRetenido: 0,
          createdAt: new Date().toISOString(),
        });
      }
    } catch {
      // Error silencioso para no romper la UI si la tabla aún no tiene datos
      setUser({
        id: userId,
        email: email,
        fullName: metadataName || email.split("@")[0],
        role: (metadataRole as UserRole) || "cliente",
        saldoDisponible: 0,
        saldoRetenido: 0,
        createdAt: new Date().toISOString(),
      });
    }
  };

  useEffect(() => {
    if (!isConfigured) {
      return;
    }

    let isMounted = true;

    // Escuchar cambios de sesión (incluye INITIAL_SESSION sin duplicar consultas)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;

      if (session?.user) {
        fetchProfile(
          session.user.id,
          session.user.email || "",
          session.user.user_metadata?.role,
          session.user.user_metadata?.full_name
        ).finally(() => {
          if (isMounted) setIsLoading(false);
        });
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [isConfigured]);

  const signOut = async () => {
    // Limpieza inmediata de estado local para evitar sensación de lag en UI
    setUser(null);
    if (isConfigured) {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Ignorar errores de red al cerrar sesión local
      }
    }
  };

  const refreshProfile = async () => {
    if (!isConfigured) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await fetchProfile(
        session.user.id,
        session.user.email || "",
        session.user.user_metadata?.role,
        session.user.user_metadata?.full_name
      );
    }
  };

  const updateAvatar = (avatarPath: string | null, avatarUrl: string | null) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            avatarPath,
            avatarUrl,
          }
        : prev
    );
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, isConfigured, signOut, refreshProfile, updateAvatar }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe utilizarse dentro de un AuthProvider");
  }
  return context;
}
