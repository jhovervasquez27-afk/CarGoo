import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  MAX_VEHICLE_PHOTOS,
  VEHICLE_PHOTOS_BUCKET,
  getStoragePublicUrl,
  validateImageBufferServer,
} from "@/lib/photos/validation";
import type { VehiclePhoto } from "@/types/vehicle";

interface DbVehiclePhotoRow {
  id: string;
  vehiculo_id: string;
  transportista_id: string;
  storage_path: string;
  file_name: string | null;
  mime_type: "image/jpeg" | "image/png" | "image/webp";
  file_size: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapVehiclePhoto(row: DbVehiclePhotoRow): VehiclePhoto {
  return {
    id: row.id,
    vehiculoId: row.vehiculo_id,
    transportistaId: row.transportista_id,
    storagePath: row.storage_path,
    url: getStoragePublicUrl(VEHICLE_PHOTOS_BUCKET, row.storage_path) || "",
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: Request) {
  try {
    const { supabase, bearerToken } = await createServerSupabaseClient(request);
    const {
      data: { user },
      error: authError,
    } = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sesión no válida. Inicia sesión para ver las fotografías." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const vehiculoId = searchParams.get("vehiculoId");

    if (!vehiculoId) {
      return NextResponse.json(
        { error: "Falta el identificador del vehículo." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("vehiculo_fotos")
      .select("*")
      .eq("vehiculo_id", vehiculoId)
      .eq("transportista_id", user.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "No se pudieron cargar las fotografías del vehículo." },
        { status: 500 }
      );
    }

    const photos = (data as DbVehiclePhotoRow[] | null)?.map(mapVehiclePhoto) || [];
    return NextResponse.json({ photos });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error al consultar fotografías: ${err.message}`
            : "Error inesperado al consultar fotografías.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, bearerToken } = await createServerSupabaseClient(request);
    const {
      data: { user },
      error: authError,
    } = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Tu sesión expiró. Inicia sesión nuevamente para subir fotografías." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const vehiculoId = formData.get("vehiculoId");

    if (typeof vehiculoId !== "string" || !vehiculoId.trim()) {
      return NextResponse.json(
        { error: "Debes asociar la fotografía a un vehículo válido." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No se recibió ninguna fotografía para subir." },
        { status: 400 }
      );
    }

    // Verificar que el vehículo pertenezca al transportista autenticado
    const { data: vehicle, error: vehicleError } = await supabase
      .from("vehiculos")
      .select("id, transportista_id")
      .eq("id", vehiculoId)
      .eq("transportista_id", user.id)
      .maybeSingle();

    if (vehicleError || !vehicle) {
      return NextResponse.json(
        { error: "No tienes permiso para agregar fotografías a este vehículo." },
        { status: 403 }
      );
    }

    // Verificar límite de fotografías por vehículo
    const { count, error: countError } = await supabase
      .from("vehiculo_fotos")
      .select("id", { count: "exact", head: true })
      .eq("vehiculo_id", vehiculoId)
      .eq("transportista_id", user.id);

    if (countError) {
      return NextResponse.json(
        { error: "No se pudo verificar la cantidad actual de fotografías." },
        { status: 500 }
      );
    }

    if ((count || 0) >= MAX_VEHICLE_PHOTOS) {
      return NextResponse.json(
        {
          error: `Ya alcanzaste el límite de ${MAX_VEHICLE_PHOTOS} fotografías para este vehículo. Elimina o reemplaza una existente si deseas subir otra.`,
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const validation = validateImageBufferServer(bytes, file.type);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const newPath = `${user.id}/${vehiculoId}/${crypto.randomUUID()}.${validation.extension}`;

    const { error: uploadError } = await supabase.storage
      .from(VEHICLE_PHOTOS_BUCKET)
      .upload(newPath, bytes, {
        contentType: validation.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `No se pudo subir la fotografía: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from("vehiculo_fotos")
      .insert({
        vehiculo_id: vehiculoId,
        transportista_id: user.id,
        storage_path: newPath,
        file_name: file.name,
        mime_type: validation.mimeType,
        file_size: bytes.byteLength,
        sort_order: count || 0,
      })
      .select()
      .single();

    if (insertError || !inserted) {
      // Rollback: eliminar archivo de Storage si falla el registro en BD
      await supabase.storage.from(VEHICLE_PHOTOS_BUCKET).remove([newPath]);
      return NextResponse.json(
        {
          error:
            "No se pudo guardar la fotografía en la base de datos. No quedaron archivos pendientes; intenta nuevamente.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      photo: mapVehiclePhoto(inserted as DbVehiclePhotoRow),
      message: "Fotografía agregada correctamente",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error inesperado al subir fotografía: ${err.message}`
            : "Error inesperado al subir fotografía.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { supabase, bearerToken } = await createServerSupabaseClient(request);
    const {
      data: { user },
      error: authError,
    } = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Tu sesión expiró. Inicia sesión nuevamente para reemplazar fotografías." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const photoId = formData.get("photoId");

    if (typeof photoId !== "string" || !photoId.trim()) {
      return NextResponse.json(
        { error: "Falta el identificador de la fotografía a reemplazar." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Selecciona una nueva fotografía para realizar el reemplazo." },
        { status: 400 }
      );
    }

    // Verificar propiedad de la fotografía específica
    const { data: existing, error: findError } = await supabase
      .from("vehiculo_fotos")
      .select("*")
      .eq("id", photoId)
      .eq("transportista_id", user.id)
      .maybeSingle();

    if (findError || !existing) {
      return NextResponse.json(
        { error: "No se encontró la fotografía o no tienes permiso para modificarla." },
        { status: 403 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const validation = validateImageBufferServer(bytes, file.type);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const oldPath = existing.storage_path as string;
    const newPath = `${user.id}/${existing.vehiculo_id}/${crypto.randomUUID()}.${validation.extension}`;

    const { error: uploadError } = await supabase.storage
      .from(VEHICLE_PHOTOS_BUCKET)
      .upload(newPath, bytes, {
        contentType: validation.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `No se pudo subir la nueva fotografía: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from("vehiculo_fotos")
      .update({
        storage_path: newPath,
        file_name: file.name,
        mime_type: validation.mimeType,
        file_size: bytes.byteLength,
        updated_at: new Date().toISOString(),
      })
      .eq("id", photoId)
      .eq("transportista_id", user.id)
      .select()
      .single();

    if (updateError || !updated) {
      // Rollback: eliminar el nuevo archivo si falla la actualización
      await supabase.storage.from(VEHICLE_PHOTOS_BUCKET).remove([newPath]);
      return NextResponse.json(
        {
          error:
            "No se pudo actualizar la fotografía en la base de datos. Se conservó tu fotografía anterior.",
        },
        { status: 500 }
      );
    }

    // Eliminar la fotografía anterior del Storage para evitar huérfanos
    if (oldPath && oldPath !== newPath) {
      await supabase.storage.from(VEHICLE_PHOTOS_BUCKET).remove([oldPath]);
    }

    return NextResponse.json({
      photo: mapVehiclePhoto(updated as DbVehiclePhotoRow),
      message: "Fotografía actualizada correctamente",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error inesperado al reemplazar fotografía: ${err.message}`
            : "Error inesperado al reemplazar fotografía.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, bearerToken } = await createServerSupabaseClient(request);
    const {
      data: { user },
      error: authError,
    } = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Tu sesión expiró. Inicia sesión nuevamente para eliminar fotografías." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const photoId = searchParams.get("photoId");

    if (!photoId) {
      return NextResponse.json(
        { error: "Falta el identificador de la fotografía a eliminar." },
        { status: 400 }
      );
    }

    const { data: existing, error: findError } = await supabase
      .from("vehiculo_fotos")
      .select("*")
      .eq("id", photoId)
      .eq("transportista_id", user.id)
      .maybeSingle();

    if (findError || !existing) {
      return NextResponse.json(
        { error: "No se encontró la fotografía o no tienes permiso para eliminarla." },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabase
      .from("vehiculo_fotos")
      .delete()
      .eq("id", photoId)
      .eq("transportista_id", user.id);

    if (deleteError) {
      return NextResponse.json(
        { error: "No se pudo eliminar la fotografía de la base de datos. Intenta nuevamente." },
        { status: 500 }
      );
    }

    const { error: storageError } = await supabase.storage
      .from(VEHICLE_PHOTOS_BUCKET)
      .remove([existing.storage_path]);

    if (storageError && !storageError.message.toLowerCase().includes("not found")) {
      // Restaurar registro si falla la eliminación en Storage para mantener consistencia
      await supabase.from("vehiculo_fotos").insert({
        id: existing.id,
        vehiculo_id: existing.vehiculo_id,
        transportista_id: existing.transportista_id,
        storage_path: existing.storage_path,
        file_name: existing.file_name,
        mime_type: existing.mime_type,
        file_size: existing.file_size,
        sort_order: existing.sort_order,
        created_at: existing.created_at,
        updated_at: existing.updated_at,
      });

      return NextResponse.json(
        {
          error:
            "No se pudo eliminar el archivo de almacenamiento. La fotografía se mantuvo intacta; intenta nuevamente.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      deletedId: photoId,
      message: "Fotografía eliminada correctamente",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error inesperado al eliminar fotografía: ${err.message}`
            : "Error inesperado al eliminar fotografía.",
      },
      { status: 500 }
    );
  }
}
