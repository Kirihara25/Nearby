import { ApiError } from "@/lib/api-error";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { handleError, ok } from "@/lib/response";
import { jsonBody } from "@/lib/parse";
import { registerSchema } from "@/server/schemas/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    await enforceRateLimit({ request, scope: "register", limit: 5, windowSeconds: 900 });
    const input = registerSchema.parse(await jsonBody(request));
    const supabase = await getSupabaseServerClient();
    const { data: existing } = await supabase.from("profiles").select("id").ilike("username", input.username).limit(1);
    if (existing?.length) throw new ApiError(409, "USERNAME_TAKEN", "用户名已存在");
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { username: input.username, display_name: input.username } },
    });
    if (error) {
      if (/already|registered|exists/i.test(error.message)) throw new ApiError(409, "EMAIL_TAKEN", "邮箱已注册");
      if (/username/i.test(error.message)) throw new ApiError(409, "USERNAME_TAKEN", "用户名已存在");
      throw error;
    }
    if (!data.user) throw new ApiError(500, "INTERNAL_ERROR", "账号创建失败");
    return ok({ user: { id: data.user.id, email: data.user.email ?? input.email }, session: data.session ? { expiresAt: data.session.expires_at } : null }, 201);
  } catch (error) { return handleError(error); }
}
