import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-project.supabase.co";
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "placeholder-publishable-key";

// Cliente de navegador Supabase con soporte para cookies de sesión (compatible con Next.js App Router)
export const supabase = createBrowserClient(supabaseUrl, supabaseKey);

/**
 * Comprueba si Supabase cuenta con credenciales reales configuradas en .env.local
 */
export function isSupabaseConfigured(): boolean {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseKey) &&
    !supabaseUrl.includes("placeholder") &&
    !supabaseKey.includes("placeholder")
  );
}
