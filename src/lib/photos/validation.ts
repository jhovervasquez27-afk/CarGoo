export const AVATAR_BUCKET = "avatars";
export const VEHICLE_PHOTOS_BUCKET = "vehicle-photos";
export const CARGO_PHOTOS_BUCKET = "cargo-photos";

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VEHICLE_PHOTOS = 10;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const ALLOWED_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export const IMAGE_ACCEPT_ATTRIBUTE = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validatePhotoFileClient(
  file: File
): { valid: true } | { valid: false; error: string } {
  if (!file || file.size === 0) {
    return {
      valid: false,
      error: "El archivo seleccionado está vacío. Por favor elige otra fotografía.",
    };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const hasValidMime = ALLOWED_IMAGE_MIME_TYPES.includes(
    file.type as AllowedImageMimeType
  );
  const hasValidExt = (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);

  if (!hasValidMime || !hasValidExt) {
    return {
      valid: false,
      error:
        "Formato no permitido. Solo se aceptan fotografías JPG, JPEG, PNG o WEBP.",
    };
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      error: `La fotografía pesa ${formatFileSize(file.size)} y supera el límite de 5 MB. Elige una imagen más liviana o comprímela antes de subirla.`,
    };
  }

  return { valid: true };
}

export function validateImageBufferServer(
  bytes: Uint8Array,
  declaredMimeType: string
):
  | { valid: true; mimeType: AllowedImageMimeType; extension: "jpg" | "png" | "webp" }
  | { valid: false; error: string } {
  if (!bytes || bytes.byteLength === 0) {
    return {
      valid: false,
      error: "El archivo recibido está vacío. Intenta seleccionarlo nuevamente.",
    };
  }

  if (bytes.byteLength > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      error: `El archivo (${formatFileSize(bytes.byteLength)}) supera el límite máximo de 5 MB permitido por el servidor.`,
    };
  }

  // Verificar firma real del archivo (magic bytes) para evitar archivos renombrados
  let detectedMime: AllowedImageMimeType | null = null;
  let extension: "jpg" | "png" | "webp" | null = null;

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedMime = "image/jpeg";
    extension = "jpg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    detectedMime = "image/png";
    extension = "png";
  }
  // WEBP: "RIFF" + 4 bytes + "WEBP"
  else if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    detectedMime = "image/webp";
    extension = "webp";
  }

  if (!detectedMime || !extension) {
    return {
      valid: false,
      error:
        "El archivo no es una imagen válida. Solo se permiten archivos reales en formato JPG, JPEG, PNG o WEBP.",
    };
  }

  if (
    declaredMimeType &&
    !ALLOWED_IMAGE_MIME_TYPES.includes(declaredMimeType as AllowedImageMimeType)
  ) {
    return {
      valid: false,
      error:
        "Tipo de archivo no permitido. Usa únicamente imágenes JPG, JPEG, PNG o WEBP.",
    };
  }

  return { valid: true, mimeType: detectedMime, extension };
}

export function getStoragePublicUrl(
  bucket: string,
  storagePath: string | null | undefined
): string | null {
  if (!storagePath) return null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes("placeholder")) return null;
  const base = supabaseUrl.replace(/\/+$/, "");
  const cleanPath = storagePath.replace(/^\/+/, "");
  return `${base}/storage/v1/object/public/${bucket}/${cleanPath}`;
}
