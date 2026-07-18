import { requireUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-error";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleError, ok } from "@/lib/response";
import { uploadEventImage } from "@/server/services/uploads";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit({ request, scope: "image-upload", limit: 20, windowSeconds: 3600, userId: user.id });
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "VALIDATION_ERROR", "缺少图片文件字段 file");
    return ok(await uploadEventImage(user.id, file), 201);
  } catch (error) { return handleError(error); }
}
