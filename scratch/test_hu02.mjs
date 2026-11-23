import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "http://127.0.0.1:56321";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const supabase = createClient(SUPABASE_URL, ANON_KEY);

const results = [];

async function runHU02Tests() {
  console.log("=== INICIANDO PRUEBAS DE HU-02: PERFIL Y DATOS DEL VEHÍCULO ===");

  const timestamp = Date.now();
  const carrier1Email = `carrier1_${timestamp}@cargoo.pe`;
  const carrier2Email = `carrier2_${timestamp}@cargoo.pe`;
  const clientEmail = `client_${timestamp}@cargoo.pe`;
  const password = "Password123!";

  // 1. Crear Transportista 1
  console.log("\n1. Registrando Transportista 1...");
  const { data: c1Auth, error: c1Err } = await supabase.auth.signUp({
    email: carrier1Email,
    password,
    options: {
      data: {
        full_name: "Raúl Quispe Transportista",
        phone: "966123456",
        role: "transportista",
      },
    },
  });

  if (c1Err || !c1Auth.session) {
    results.push({ test: "Creación Transportista 1", status: "Fallida", error: c1Err?.message });
    return;
  }
  const c1Token = c1Auth.session.access_token;
  const c1Id = c1Auth.user.id;
  results.push({ test: "Creación Transportista 1", status: "Aprobada", detail: `ID: ${c1Id}` });

  const c1Client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${c1Token}` } },
  });

  // 2. Registro exitoso de Licencia y Vehículo (Transportista 1)
  console.log("2. Registrando Licencia y Vehículo para Transportista 1...");
  const testLicense = `Q${timestamp.toString().slice(-7)}`;
  const testPlate = `AY-${timestamp.toString().slice(-4)}`;

  const { data: tData, error: tErr } = await c1Client
    .from("transportistas")
    .insert({
      id: c1Id,
      licencia: testLicense,
      is_habilitado: true,
    })
    .select()
    .single();

  if (tErr) {
    results.push({ test: "Registro Licencia Transportista", status: "Fallida", error: tErr.message });
  } else {
    results.push({ test: "Registro Licencia Transportista", status: "Aprobada", detail: `Licencia: ${tData.licencia}` });
  }

  const { data: vData, error: vErr } = await c1Client
    .from("vehiculos")
    .insert({
      transportista_id: c1Id,
      categoria: "camioneta",
      placa: testPlate,
      marca: "Toyota",
      modelo: "Hilux 4x4",
      capacidad_kg: 1500,
    })
    .select()
    .single();

  if (vErr) {
    results.push({ test: "Registro Vehículo Exitoso", status: "Fallida", error: vErr.message });
  } else {
    results.push({
      test: "Registro Vehículo Exitoso",
      status: "Aprobada",
      detail: `Vehículo ID: ${vData.id}, Placa: ${vData.placa}, Capacidad: ${vData.capacidad_kg}kg`,
    });
  }

  // 3. Rechazo de Placa Duplicada
  console.log("3. Probando Rechazo de Placa Duplicada con Transportista 2...");
  const { data: c2Auth } = await supabase.auth.signUp({
    email: carrier2Email,
    password,
    options: {
      data: {
        full_name: "Segundo Transportista",
        phone: "966987654",
        role: "transportista",
      },
    },
  });

  const c2Token = c2Auth.session.access_token;
  const c2Id = c2Auth.user.id;
  const c2Client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${c2Token}` } },
  });

  // Registrar licencia para T2
  await c2Client.from("transportistas").insert({
    id: c2Id,
    licencia: `Q${(timestamp + 1).toString().slice(-7)}`,
    is_habilitado: true,
  });

  // Intentar registrar la MISMA placa que T1
  const { error: dupPlateErr } = await c2Client.from("vehiculos").insert({
    transportista_id: c2Id,
    categoria: "moto",
    placa: testPlate, // Placa repetida
    marca: "Bajaj",
    modelo: "Torito",
    capacidad_kg: 150,
  });

  if (dupPlateErr && (dupPlateErr.code === "23505" || dupPlateErr.message.includes("violates unique constraint"))) {
    results.push({
      test: "Rechazo de Placa Duplicada",
      status: "Aprobada",
      detail: "PostgreSQL bloqueó placa duplicada por restricción UNIQUE (23505)",
    });
  } else {
    results.push({
      test: "Rechazo de Placa Duplicada",
      status: "Fallida",
      error: dupPlateErr ? dupPlateErr.message : "Permitió duplicar la placa",
    });
  }

  // 4. Bloqueo de Usuarios con Rol Cliente
  console.log("4. Probando Bloqueo de Registro Vehicular para Rol Cliente...");
  const { data: clAuth } = await supabase.auth.signUp({
    email: clientEmail,
    password,
    options: {
      data: {
        full_name: "Cliente Sin Vehículo",
        phone: "955112233",
        role: "cliente",
      },
    },
  });

  const clToken = clAuth.session.access_token;
  const clId = clAuth.user.id;
  const clClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${clToken}` } },
  });

  // Intentar registrar como transportista
  const { error: clientInsertErr } = await clClient.from("transportistas").insert({
    id: clId,
    licencia: `Q${(timestamp + 2).toString().slice(-7)}`,
    is_habilitado: true,
  });

  if (clientInsertErr) {
    results.push({
      test: "Bloqueo RLS a Rol Cliente",
      status: "Aprobada",
      detail: `RLS denegó inserción al cliente: ${clientInsertErr.message}`,
    });
  } else {
    results.push({
      test: "Bloqueo RLS a Rol Cliente",
      status: "Fallida",
      error: "Permitió al cliente registrarse como transportista",
    });
  }

  // 5. Restricción de Acceso a Registros Ajenos (RLS SELECT)
  console.log("5. Probando Restricción de Acceso a Vehículo Ajeno...");
  const { data: foreignVehicles } = await c2Client
    .from("vehiculos")
    .select("*")
    .eq("transportista_id", c1Id);

  if (!foreignVehicles || foreignVehicles.length === 0) {
    results.push({
      test: "Restricción Acceso a Registro Ajeno",
      status: "Aprobada",
      detail: "RLS devolvió 0 filas al intentar consultar el vehículo de otro transportista",
    });
  } else {
    results.push({
      test: "Restricción Acceso a Registro Ajeno",
      status: "Fallida",
      error: `Permitió consultar vehículo ajeno: ${JSON.stringify(foreignVehicles)}`,
    });
  }

  // 6. Consultar y Actualizar el Registro Propio
  console.log("6. Consultando y Actualizando Registro Propio de Transportista 1...");
  const { data: ownVehicles, error: ownVehErr } = await c1Client
    .from("vehiculos")
    .select("*")
    .eq("transportista_id", c1Id);

  if (!ownVehErr && ownVehicles && ownVehicles.length === 1) {
    results.push({
      test: "Consulta de Vehículo Propio",
      status: "Aprobada",
      detail: `Placa consultada: ${ownVehicles[0].placa}`,
    });
  } else {
    results.push({
      test: "Consulta de Vehículo Propio",
      status: "Fallida",
      error: ownVehErr?.message || "No devolvió el registro propio",
    });
  }

  // Actualizar modelo
  const { data: updatedVeh, error: updateVehErr } = await c1Client
    .from("vehiculos")
    .update({ modelo: "Hilux 4x4 Edición Especial" })
    .eq("transportista_id", c1Id)
    .select()
    .single();

  if (!updateVehErr && updatedVeh.modelo.includes("Especial")) {
    results.push({
      test: "Actualización de Datos de Vehículo",
      status: "Aprobada",
      detail: `Nuevo modelo: ${updatedVeh.modelo}`,
    });
  } else {
    results.push({
      test: "Actualización de Datos de Vehículo",
      status: "Fallida",
      error: updateVehErr?.message || "No actualizó el modelo",
    });
  }

  console.log("\n=== RESULTADOS FINALES DE PRUEBAS HU-02 ===");
  console.table(results);
}

runHU02Tests().catch(console.error);
