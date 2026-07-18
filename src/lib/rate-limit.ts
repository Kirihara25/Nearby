import { ApiError } from "@/lib/api-error";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type RateLimitScope = "register" | "login" | "event-create" | "comment-create" | "image-upload";

interface RateLimitOptions {
  request: Request;
  scope: RateLimitScope;
  limit: number;
  windowSeconds: number;
  userId?: string;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim()
    ?? request.headers.get("x-real-ip")?.trim()
    ?? "unknown";
}

export async function enforceRateLimit(options: RateLimitOptions) {
  const source = options.userId ? `user:${options.userId}` : `ip:${clientIp(options.request)}`;
  const identityHash = await sha256(`${options.scope}:${source}`);
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_scope: options.scope,
    p_identity_hash: identityHash,
    p_limit: options.limit,
    p_window_seconds: options.windowSeconds,
  });
  if (error) throw error;
  if (data !== true) throw new ApiError(429, "RATE_LIMITED", "请求过于频繁，请稍后再试");
}
