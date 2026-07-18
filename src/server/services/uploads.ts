import { ApiError } from "@/lib/api-error";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const EVENT_IMAGE_BUCKET = "event-images";
export const MAX_EVENT_IMAGE_BYTES = 5 * 1024 * 1024;

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function validateEventImage(file: File) {
  if (!file.size) throw new ApiError(400, "VALIDATION_ERROR", "图片不能为空");
  if (file.size > MAX_EVENT_IMAGE_BYTES) throw new ApiError(413, "FILE_TOO_LARGE", "图片不能超过 5MB");
  const extension = extensions[file.type];
  if (!extension) throw new ApiError(415, "FILE_TYPE_UNSUPPORTED", "仅支持 JPEG、PNG 和 WebP 图片");
  return extension;
}

export async function uploadEventImage(userId: string, file: File) {
  const extension = validateEventImage(file);
  const storagePath = `events/${userId}/${crypto.randomUUID()}.${extension}`;
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.storage.from(EVENT_IMAGE_BUCKET).upload(storagePath, file, {
    cacheControl: "3600",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(EVENT_IMAGE_BUCKET).getPublicUrl(storagePath);
  return { storagePath, publicUrl: data.publicUrl, mimeType: file.type, size: file.size };
}
