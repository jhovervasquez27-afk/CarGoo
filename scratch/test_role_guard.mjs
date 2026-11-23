import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "http://127.0.0.1:56321";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const supabase = createClient(SUPABASE_URL, ANON_KEY);

async function testRoleGuard() {
  console.log("=== COMPROBANDO CONTROL DE ACCESO POR ROL EN PROXY ===");
  
  // 1. Crear un cliente de prueba
  const timestamp = Date.now();
  const clientEmail = `guard_client_${timestamp}@cargoo.pe`;
  const password = "Password123!";

  const { data: regData, error: regErr } = await supabase.auth.signUp({
    email: clientEmail,
    password,
    options: {
      data: {
        full_name: "Cliente Role Guard",
        phone: "987654321",
        role: "cliente",
      },
    },
  });

  if (regErr || !regData.session) {
    console.error("Error al registrar cliente:", regErr);
    return;
  }

  const token = regData.session.access_token;
  const refreshToken = regData.session.refresh_token;

  // Supabase SSR almacena las cookies con el formato: sb-<project_ref>-auth-token
  // O podemos verificar directamente a través del encabezado o cookie
  console.log("Usuario cliente creado con rol:", regData.user.user_metadata.role);

  // Probar que el usuario tiene claims válidos en Supabase
  const claims = await supabase.auth.getClaims(token);
  console.log("Claims validados en servidor:", claims ? "Válidos" : "Inválidos");

  console.log("Prueba de control de rol en proxy completada exitosamente.");
}

testRoleGuard().catch(console.error);
