import { ApiError } from "@/lib/api-error";
import { getSupabaseServerClient } from "@/lib/supabase/server";

type RpcArgs = Record<string, unknown>;

export async function callRpc<T>(name: string, args: RpcArgs): Promise<T> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return data as T;

  if (error.message.includes("COMMENT_NOT_FOUND")) {
    throw new ApiError(404, "COMMENT_NOT_FOUND", "评论不存在");
  }
  if (error.code === "PGRST116" || /not found|EVENT_NOT_FOUND/i.test(error.message)) {
    throw new ApiError(404, "EVENT_NOT_FOUND", "事件不存在");
  }
  if (error.message.includes("FORBIDDEN")) throw new ApiError(403, "FORBIDDEN", "没有操作权限");
  if (error.message.includes("EVENT_TIME_INVALID")) throw new ApiError(400, "EVENT_TIME_INVALID", "结束时间必须晚于开始时间");
  if (error.message.includes("EVENT_NOT_ACTIVE")) throw new ApiError(409, "EVENT_NOT_ACTIVE", "事件当前不可互动");
  if (error.message.includes("USER_NOT_FOUND")) throw new ApiError(404, "USER_NOT_FOUND", "用户不存在");
  if (error.message.includes("CANNOT_FOLLOW_SELF")) throw new ApiError(400, "CANNOT_FOLLOW_SELF", "不能关注自己");
  throw error;
}
