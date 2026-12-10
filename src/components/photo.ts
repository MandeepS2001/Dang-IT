/**
 * Re-encodes an image through a canvas. This drops EXIF metadata (including
 * GPS location) because only pixel data is copied. Size is capped.
 */
export async function sanitiseImage(file: File, maxEdge = 2000): Promise<{ blob: Blob; width: number; height: number }> {
  if (!["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(file.type)) throw new Error("Please choose a JPEG, PNG or WebP image.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Images must be under 20 MB.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not process image"))), "image/jpeg", 0.88));
  return { blob, width: w, height: h };
}
