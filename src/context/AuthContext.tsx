"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { UserProfile, UserRole } from "@/types/auth";

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  isConfigured: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isConfigured = isSupabaseConfigured();

  const fetchProfile = async (userId: string, email: string, metadataRole?: string, metadataName?: string) => {
    try {
      // Intentar leer de la tabla public.usuarios
      const { data, error } = await supabase
        .from("usuarios")
        .select("*")
        .eq("id", userId)
        .single();

      if (data && !error) {
        setUser({
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          phone: data.phone || undefined,
          role: (data.role as UserRole) || "cliente",
          createdAt: data.created_at,
        });
      } else {
        // Fallback a los metadatos de la sesión
        setUser({
          id: userId,
          email: email,
          fullName: metadataName || email.split("@")[0],
          role: (metadataRole as UserRole) || "cliente",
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
        createdAt: new Date().toISOString(),
      });
    }
  };

  useEffect(() => {
    if (!isConfigured) {
      setIsLoading(false);
      return;
    }

    // Comprobar sesión actual activa
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfile(
          session.user.id,
          session.user.email || "",
          session.user.user_metadata?.role,
          session.user.user_metadata?.full_name
        ).finally(() => setIsLoading(false));
      } else {
        setIsLoading(false);
      }
    });

    // Escuchar cambios de sesión
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(
          session.user.id,
          session.user.email || "",
          session.user.user_metadata?.role,
          session.user.user_metadata?.full_name
        ).finally(() => setIsLoading(false));
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [isConfigured]);

  const signOut = async () => {
    if (isConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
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

  return (
    <AuthContext.Provider value={{ user, isLoading, isConfigured, signOut, refreshProfile }}>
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
