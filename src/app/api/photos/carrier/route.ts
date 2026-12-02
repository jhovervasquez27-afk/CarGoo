import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  AVATAR_BUCKET,
  getStoragePublicUrl,
  validateImageBufferServer,
} from "@/lib/photos/validation";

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
        { error: "Tu sesión expiró o no has iniciado sesión. Vuelve a ingresar para continuar." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No se recibió ninguna fotografía. Selecciona una imagen e intenta de nuevo." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const validation = validateImageBufferServer(bytes, file.type);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // Obtener ruta actual para limpiarla luego de actualizar
    const { data: currentProfile, error: profileReadError } = await supabase
      .from("usuarios")
      .select("avatar_path")
      .eq("id", user.id)
      .single();

    if (profileReadError) {
      return NextResponse.json(
        { error: "No se pudo verificar tu perfil de usuario. Intenta nuevamente." },
        { status: 500 }
      );
    }

    const oldAvatarPath = currentProfile?.avatar_path as string | null;
    const newPath = `${user.id}/${crypto.randomUUID()}.${validation.extension}`;

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(newPath, bytes, {
        contentType: validation.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        {
          error: `No se pudo subir la fotografía al almacenamiento: ${uploadError.message}`,
        },
        { status: 500 }
      );
    }

    const { error: updateError } = await supabase
      .from("usuarios")
      .update({
        avatar_path: newPath,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      // Rollback: evitar archivo huérfano si falla la base de datos
      await supabase.storage.from(AVATAR_BUCKET).remove([newPath]);
      return NextResponse.json(
        {
          error:
            "Ocurrió un error al guardar la referencia de tu fotografía. No se realizaron cambios; intenta nuevamente.",
        },
        { status: 500 }
      );
    }

    // Eliminar foto anterior si existía
    if (oldAvatarPath && oldAvatarPath !== newPath) {
      await supabase.storage.from(AVATAR_BUCKET).remove([oldAvatarPath]);
    }

    return NextResponse.json({
      avatarPath: newPath,
      avatarUrl: getStoragePublicUrl(AVATAR_BUCKET, newPath),
      message: oldAvatarPath
        ? "Fotografía actualizada correctamente"
        : "Fotografía subida correctamente",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Error inesperado al procesar la fotografía: ${err.message}`
            : "Error inesperado al procesar la fotografía.",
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
        { error: "Tu sesión expiró o no has iniciado sesión. Vuelve a ingresar para continuar." },
        { status: 401 }
      );
    }

    const { data: currentProfile, error: profileReadError } = await supabase
      .from("usuarios")
      .select("avatar_path")
      .eq("id", user.id)
      .single();

    if (profileReadError) {
      return NextResponse.json(
        { error: "No se pudo consultar tu perfil actual. Intenta nuevamente." },
        { status: 500 }
      );
    }

    const currentPath = currentProfile?.avatar_path as string | null;
    if (!currentPath) {
      return NextResponse.json({
        avatarPath: null,
        avatarUrl: null,
        message: "Tu perfil ya utiliza el avatar predeterminado.",
      });
    }

    const { error: updateError } = await supabase
      .from("usuarios")
      .update({
        avatar_path: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      return NextResponse.json(
        { error: "No se pudo eliminar la fotografía de tu perfil. Intenta nuevamente." },
        { status: 500 }
      );
    }

    const { error: removeError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .remove([currentPath]);

    if (removeError && !removeError.message.toLowerCase().includes("not found")) {
      // Restaurar referencia para evitar estado inconsistente entre BD y Storage
      await supabase
        .from("usuarios")
        .update({
          avatar_path: currentPath,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      return NextResponse.json(
        {
          error:
            "No se pudo eliminar el archivo de imagen del servidor. Intenta nuevamente en unos segundos.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      avatarPath: null,
      avatarUrl: null,
      message: "Fotografía eliminada correctamente",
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
