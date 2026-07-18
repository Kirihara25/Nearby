import { ApiError } from "@/lib/api-error";

export async function jsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "请求体必须是有效 JSON");
  }
}
