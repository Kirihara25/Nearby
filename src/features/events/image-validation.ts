export const MAX_EVENT_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateEventImage(file: { size: number; type: string }) {
  if (!ACCEPTED_TYPES.has(file.type)) return "仅支持 JPEG、PNG 或 WebP 图片";
  if (file.size > MAX_EVENT_IMAGE_BYTES) return "图片不能超过 5MB";
  return null;
}
