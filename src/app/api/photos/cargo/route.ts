import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  CARGO_PHOTOS_BUCKET,
  getStoragePublicUrl,
  validateImageBufferServer,
} from "@/lib/photos/validation";

function belongsToUser(path: string, userId: string) {
  return path.startsWith(`${userId}/`);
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
        { error: "Tu sesión expiró. Inicia sesión nuevamente para subir la fotografía." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No se recibió ninguna fotografía de la carga." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const validation = validateImageBufferServer(bytes, file.type);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const path = `${user.id}/${crypto.randomUUID()}.${validation.extension}`;

    const { error: uploadError } = await supabase.storage
      .from(CARGO_PHOTOS_BUCKET)
      .upload(path, bytes, {
        contentType: validation.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `No se pudo subir la fotografía: ${uploadError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      path,
      url: getStoragePublicUrl(CARGO_PHOTOS_BUCKET, path),
      message: "Fotografía de la carga subida correctamente",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error inesperado al subir la fotografía: ${err.message}`
            : "Error inesperado al subir la fotografía.",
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
        { error: "Tu sesión expiró. Inicia sesión nuevamente para eliminar la fotografía." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const path = searchParams.get("path");

    if (!path) {
      return NextResponse.json(
        { error: "Falta la ruta de la fotografía a eliminar." },
        { status: 400 }
      );
    }

    if (!belongsToUser(path, user.id)) {
      return NextResponse.json(
        { error: "No tienes permiso para eliminar esta fotografía." },
        { status: 403 }
      );
    }

    const { error: storageError } = await supabase.storage
      .from(CARGO_PHOTOS_BUCKET)
      .remove([path]);

    if (storageError && !storageError.message.toLowerCase().includes("not found")) {
      return NextResponse.json(
        { error: "No se pudo eliminar la fotografía. Intenta nuevamente." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      path,
      message: "Fotografía de la carga eliminada correctamente",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error inesperado al eliminar la fotografía: ${err.message}`
            : "Error inesperado al eliminar la fotografía.",
      },
      { status: 500 }
    );
  }
}
