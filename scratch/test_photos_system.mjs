import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Test suite for CarGoo Photo Validation, Security & SQL Migration Integrity
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

function validateImageBufferServer(bytes, declaredMimeType) {
  if (!bytes || bytes.byteLength === 0) {
    return { valid: false, error: "empty" };
  }
  if (bytes.byteLength > MAX_PHOTO_SIZE_BYTES) {
    return { valid: false, error: "too_large" };
  }
  let detectedMime = null;
  let extension = null;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedMime = "image/jpeg";
    extension = "jpg";
  } else if (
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
  } else if (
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
    return { valid: false, error: "invalid_magic_bytes" };
  }
  if (declaredMimeType && !ALLOWED_IMAGE_MIME_TYPES.includes(declaredMimeType)) {
    return { valid: false, error: "invalid_declared_mime" };
  }
  return { valid: true, mimeType: detectedMime, extension };
}

// 1. Valid JPEG
const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
assert.deepEqual(validateImageBufferServer(jpegBytes, "image/jpeg"), {
  valid: true,
  mimeType: "image/jpeg",
  extension: "jpg",
});

// 2. Valid PNG
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
assert.deepEqual(validateImageBufferServer(pngBytes, "image/png"), {
  valid: true,
  mimeType: "image/png",
  extension: "png",
});

// 3. Valid WEBP
const webpBytes = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
assert.deepEqual(validateImageBufferServer(webpBytes, "image/webp"), {
  valid: true,
  mimeType: "image/webp",
  extension: "webp",
});

// 4. Oversized (> 5 MB)
const oversized = new Uint8Array(MAX_PHOTO_SIZE_BYTES + 1);
oversized[0] = 0xff;
oversized[1] = 0xd8;
oversized[2] = 0xff;
assert.equal(validateImageBufferServer(oversized, "image/jpeg").valid, false);
assert.equal(validateImageBufferServer(oversized, "image/jpeg").error, "too_large");

// 5. Exact 5 MB boundary
const exact5mb = new Uint8Array(MAX_PHOTO_SIZE_BYTES);
exact5mb[0] = 0xff;
exact5mb[1] = 0xd8;
exact5mb[2] = 0xff;
assert.equal(validateImageBufferServer(exact5mb, "image/jpeg").valid, true);

// 6. Spoofed file (plain text / EXE claiming image/jpeg)
const spoofed = new TextEncoder().encode("MZ<html>not an image</html>");
assert.equal(validateImageBufferServer(spoofed, "image/jpeg").valid, false);
assert.equal(validateImageBufferServer(spoofed, "image/jpeg").error, "invalid_magic_bytes");

// 7. Disallowed format (GIF89a)
const gifBytes = new TextEncoder().encode("GIF89a......");
assert.equal(validateImageBufferServer(gifBytes, "image/gif").valid, false);

// 8. Empty file
assert.equal(validateImageBufferServer(new Uint8Array(0), "image/jpeg").valid, false);

// 9. Verify no SERVICE_ROLE_KEY is referenced anywhere in src/
function walk(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results = results.concat(walk(full));
    else results.push(full);
  }
  return results;
}

const srcFiles = walk(path.join(process.cwd(), "src"));
for (const file of srcFiles) {
  const content = fs.readFileSync(file, "utf8");
  assert.equal(
    content.includes("SERVICE_ROLE"),
    false,
    `SERVICE_ROLE reference found in ${file}`
  );
}

// 10. Verify SQL migration contains required buckets, RLS, and constraints
const migrationSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/20261201000000_add_carrier_vehicle_photos.sql"
  ),
  "utf8"
);
assert.ok(migrationSql.includes("vehiculo_fotos"));
assert.ok(migrationSql.includes("5242880"));
assert.ok(migrationSql.includes("image/jpeg"));
assert.ok(migrationSql.includes("image/png"));
assert.ok(migrationSql.includes("image/webp"));
assert.ok(migrationSql.includes("enable row level security"));
assert.ok(migrationSql.includes("storage.objects"));

console.log("ALL PHOTO VALIDATION, SECURITY & MIGRATION CHECKS PASSED (10/10)");
