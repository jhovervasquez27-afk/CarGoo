// HU-01: Tipos para Acceso y Registro Web
export type UserRole = "cliente" | "transportista";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  avatarPath?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
}

export interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  error: string | null;
}
