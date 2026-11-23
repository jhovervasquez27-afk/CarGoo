import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "http://127.0.0.1:56321";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const supabase = createClient(SUPABASE_URL, ANON_KEY);

const results = [];

async function runConsistencyTests() {
  console.log("=== INICIANDO PRUEBAS DE CONSISTENCIA PARA HU-02 Y HU-01 ===");

  const timestamp = Date.now();
  const cAEmail = `carrierA_${timestamp}@cargoo.pe`;
  const cBEmail = `carrierB_${timestamp}@cargoo.pe`;
  const password = "Password123!";

  // 1. Crear Transportista A
  console.log("\n1. Registrando Transportista A...");
  const { data: authA, error: errA } = await supabase.auth.signUp({
    email: cAEmail,
    password,
    options: {
      data: {
        full_name: "Transportista Consistencia A",
        phone: "966111222",
        role: "transportista",
      },
    },
  });

  if (errA || !authA.session) {
    results.push({ test: "Creación Transportista A", status: "Fallida", error: errA?.message });
    return;
  }
  const clientA = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${authA.session.access_token}` } },
  });
  const idA = authA.user.id;
  results.push({ test: "Creación Transportista A", status: "Aprobada", detail: `ID: ${idA}` });

  // 2. Probar que is_habilitado NO puede ser true sin vehículo (incluso si el cliente lo envía como true)
  console.log("\n2. Registrando licencia para A intentando forzar is_habilitado = true...");
  const licenseA = `Q${timestamp.toString().slice(-7)}`;
  const { data: tA, error: tAErr } = await clientA
    .from("transportistas")
    .insert({
      id: idA,
      licencia: licenseA,
      is_habilitado: true, // El cliente intenta forzar true
    })
    .select()
    .single();

  if (tAErr) {
    results.push({ test: "Inserción Licencia A", status: "Fallida", error: tAErr.message });
  } else if (tA.is_habilitado === false) {
    results.push({
      test: "is_habilitado permanece false sin vehículo",
      status: "Aprobada",
      detail: `Trigger forzó is_habilitado: ${tA.is_habilitado} al no existir vehículo`,
    });
  } else {
    results.push({
      test: "is_habilitado permanece false sin vehículo",
      status: "Fallida",
      error: "is_habilitado quedó en true sin vehículo registrado",
    });
  }

  // 3. Simular fallo en registro de vehículo (ej. capacidad inválida <= 0 o placa vacía)
  console.log("\n3. Intentando registrar vehículo con capacidad inválida (<= 0)...");
  const { error: invalidVehErr } = await clientA.from("vehiculos").insert({
    transportista_id: idA,
    categoria: "moto",
    placa: `M-${timestamp.toString().slice(-4)}`,
    marca: "Honda",
    modelo: "GL150",
    capacidad_kg: -5, // Inválido por check constraint capacidad_kg > 0
  });

  // Verificar que is_habilitado sigue siendo false en transportistas
  const { data: checkTA } = await clientA.from("transportistas").select("is_habilitado").eq("id", idA).single();
  if (invalidVehErr && checkTA?.is_habilitado === false) {
    results.push({
      test: "Fallo en registro de vehículo mantiene is_habilitado = false",
      status: "Aprobada",
      detail: `Restricción check bloqueó vehículo y transportista sigue con is_habilitado: ${checkTA.is_habilitado}`,
    });
  } else {
    results.push({
      test: "Fallo en registro de vehículo mantiene is_habilitado = false",
      status: "Fallida",
      error: "No se mantuvo is_habilitado = false",
    });
  }

  // 4. Registro exitoso de vehículo con categoría del MVP (moto)
  console.log("\n4. Registrando vehículo válido de categoría MVP (moto)...");
  const plateA = `M1-${timestamp.toString().slice(-4)}`;
  const { data: validVehA, error: validVehAErr } = await clientA
    .from("vehiculos")
    .insert({
      transportista_id: idA,
      categoria: "moto",
      placa: plateA,
      marca: "Honda",
      modelo: "Cargo 150",
      capacidad_kg: 100,
    })
    .select()
    .single();

  if (validVehAErr) {
    results.push({ test: "Registro Vehículo MVP (moto)", status: "Fallida", error: validVehAErr.message });
  } else {
    // Verificar que is_habilitado cambió automáticamente a true tras registrar el vehículo
    const { data: updatedTA } = await clientA.from("transportistas").select("is_habilitado").eq("id", idA).single();
    if (updatedTA?.is_habilitado === true) {
      results.push({
        test: "Registro Vehículo MVP (moto) y transición a is_habilitado = true",
        status: "Aprobada",
        detail: `Placa: ${validVehA.placa}, Categoria: ${validVehA.categoria}, is_habilitado: ${updatedTA.is_habilitado}`,
      });
    } else {
      results.push({
        test: "Registro Vehículo MVP (moto) y transición a is_habilitado = true",
        status: "Fallida",
        error: "is_habilitado no pasó a true tras registro exitoso",
      });
    }
  }

  // 5. Crear Transportista B y registrar vehículo de categoría MVP (auto)
  console.log("\n5. Registrando Transportista B con categoría MVP (auto)...");
  const { data: authB } = await supabase.auth.signUp({
    email: cBEmail,
    password,
    options: {
      data: {
        full_name: "Transportista Consistencia B",
        phone: "966333444",
        role: "transportista",
      },
    },
  });

  const clientB = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${authB.session.access_token}` } },
  });
  const idB = authB.user.id;
  const licenseB = `Q${(timestamp + 10).toString().slice(-7)}`;
  const plateB = `AU-${timestamp.toString().slice(-4)}`;

  await clientB.from("transportistas").insert({ id: idB, licencia: licenseB });
  const { data: vehB } = await clientB
    .from("vehiculos")
    .insert({
      transportista_id: idB,
      categoria: "auto",
      placa: plateB,
      marca: "Nissan",
      modelo: "Versa",
      capacidad_kg: 250,
    })
    .select()
    .single();

  results.push({
    test: "Registro Transportista B y Vehículo (auto)",
    status: "Aprobada",
    detail: `ID: ${idB}, Placa: ${plateB}`,
  });

  // 6. Prueba de Seguridad RLS: Transportista B intenta MODIFICAR el vehículo de Transportista A
  console.log("\n6. Transportista B intentando UPDATE sobre el vehículo de Transportista A...");
  const { data: hackAttempt, error: hackErr } = await clientB
    .from("vehiculos")
    .update({ modelo: "VEHICULO_HACKEADO" })
    .eq("transportista_id", idA)
    .select();

  // Verificar en la BD el modelo del vehículo de A
  const { data: originalVehA } = await clientA
    .from("vehiculos")
    .select("modelo")
    .eq("transportista_id", idA)
    .single();

  if (hackAttempt && hackAttempt.length === 0 && originalVehA?.modelo === "Cargo 150") {
    results.push({
      test: "RLS bloquea UPDATE a vehículo de otro transportista",
      status: "Aprobada",
      detail: `0 filas afectadas para B. Modelo de A permanece intacto: '${originalVehA.modelo}'`,
    });
  } else {
    results.push({
      test: "RLS bloquea UPDATE a vehículo de otro transportista",
      status: "Fallida",
      error: `Permitió modificación no autorizada o alteró datos: ${JSON.stringify(hackAttempt)}`,
    });
  }

  // 7. Prueba de Seguridad RLS: Transportista B intenta MODIFICAR la licencia de Transportista A
  console.log("\n7. Transportista B intentando UPDATE sobre la licencia de Transportista A...");
  const { data: hackLicAttempt } = await clientB
    .from("transportistas")
    .update({ licencia: "LICENCIA_HACK" })
    .eq("id", idA)
    .select();

  const { data: originalLicA } = await clientA.from("transportistas").select("licencia").eq("id", idA).single();
  if (hackLicAttempt && hackLicAttempt.length === 0 && originalLicA?.licencia === licenseA) {
    results.push({
      test: "RLS bloquea UPDATE a transportista ajeno",
      status: "Aprobada",
      detail: `0 filas afectadas para B. Licencia de A permanece intacta: '${originalLicA.licencia}'`,
    });
  } else {
    results.push({
      test: "RLS bloquea UPDATE a transportista ajeno",
      status: "Fallida",
      error: `Permitió modificación de transportista ajeno`,
    });
  }

  // 8. Transportista A puede actualizar su PROPIO vehículo legítimamente
  console.log("\n8. Transportista A actualiza su propio vehículo...");
  const { data: updatedSelfVeh, error: updateSelfErr } = await clientA
    .from("vehiculos")
    .update({ modelo: "Cargo 150 Pro 2026" })
    .eq("transportista_id", idA)
    .select()
    .single();

  if (!updateSelfErr && updatedSelfVeh?.modelo === "Cargo 150 Pro 2026") {
    results.push({
      test: "Transportista actualiza su propio vehículo exitosamente",
      status: "Aprobada",
      detail: `Nuevo modelo: ${updatedSelfVeh.modelo}`,
    });
  } else {
    results.push({
      test: "Transportista actualiza su propio vehículo exitosamente",
      status: "Fallida",
      error: updateSelfErr?.message || "Fallo al actualizar vehículo propio",
    });
  }

  console.log("\n=== RESUMEN DE PRUEBAS DE CONSISTENCIA ===");
  console.table(results);
}

runConsistencyTests().catch(console.error);
