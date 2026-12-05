import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class {};
}

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("="))
    .map((line) => {
      const idx = line.indexOf("=");
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim().replace(/^"|"$/g, "")];
    })
);

function newClient() {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

const client = newClient();
const carrier = newClient();

const cl = await client.auth.signInWithPassword({
  email: "smoke_client_1796427519@cargoo.pe",
  password: "Password123!",
});
if (cl.error) throw cl.error;

const ca = await carrier.auth.signInWithPassword({
  email: "smoke_carrier_1796428663297@cargoo.pe",
  password: "Password123!",
});
if (ca.error) throw ca.error;

const created = await client.rpc("confirmar_y_publicar_solicitud", {
  p_categoria_vehiculo: "camioneta",
  p_descripcion_carga: "Verificación de modal de penalidad completa",
  p_requiere_ayudantes: false,
  p_origen_texto: "Origen verificación Huamanga",
  p_destino_texto: "Destino verificación Huamanga",
  p_distancia_km: 10,
  p_fecha_servicio: "2026-12-08",
  p_hora_salida: "09:00:00",
  p_precio_total: 100,
});
if (created.error) throw created.error;

const accepted = await carrier.rpc("aceptar_solicitud_transportista", {
  p_solicitud_id: created.data,
});
if (accepted.error) throw accepted.error;

console.log(JSON.stringify({ solicitud: created.data, estado: accepted.data.estado }, null, 2));
