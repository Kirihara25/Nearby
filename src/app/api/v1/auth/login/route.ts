import { ApiError } from "@/lib/api-error";
import { jsonBody } from "@/lib/parse";
import { handleError, ok } from "@/lib/response";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/server/schemas/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    await enforceRateLimit({ request, scope: "login", limit: 10, windowSeconds: 900 });
    const input = loginSchema.parse(await jsonBody(request));
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword(input);
    if (error) throw new ApiError(401, "AUTH_REQUIRED", "邮箱或密码错误");
    const { data: profile, error: profileError } = await supabase.from("profiles").select("id,username,display_name,avatar_path,bio").eq("id", data.user.id).single();
    if (profileError || !profile) throw new ApiError(500, "INTERNAL_ERROR", "用户资料不可用");
    return ok({
      user: {
        id: data.user.id,
        email: data.user.email ?? input.email,
        profile: {
          id: profile.id,
          username: profile.username,
          displayName: profile.display_name,
          avatarPath: profile.avatar_path,
          bio: profile.bio,
        },
      },
      session: { expiresAt: data.session.expires_at },
    });
  } catch (error) { return handleError(error); }
}
