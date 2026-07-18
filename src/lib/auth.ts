import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api-error";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function requireUser(): Promise<User> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ApiError(401, "AUTH_REQUIRED", "请先登录");
  return data.user;
}

export async function optionalUser(): Promise<User | null> {
  const supabase = await getSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
