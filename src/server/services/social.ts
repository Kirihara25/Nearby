import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api-error";
import { callRpc } from "@/server/repositories/rpc";
import { z } from "zod";

const commentCursorSchema = z.object({ createdAt: z.iso.datetime({ offset: true }), id: z.uuid() });

export function encodeCommentCursor(createdAt: string, id: string) {
  return Buffer.from(`${createdAt}|${id}`).toString("base64url");
}

export function decodeCommentCursor(cursor: string) {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    if (Buffer.from(decoded).toString("base64url") !== cursor) throw new Error();
    const parts = decoded.split("|");
    if (parts.length !== 2) throw new Error();
    const parsed = commentCursorSchema.parse({ createdAt: parts[0], id: parts[1] });
    return { createdAt: new Date(parsed.createdAt).toISOString(), id: parsed.id };
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "评论游标不合法");
  }
}

export async function createComment(userId: string, eventId: string, content: string) {
  return callRpc("create_comment", { p_user_id: userId, p_event_id: eventId, p_content: content });
}

export async function deleteComment(userId: string, commentId: string) {
  await callRpc("delete_comment", { p_user_id: userId, p_comment_id: commentId });
}

export async function listComments(eventId: string, cursor: string | undefined, limit: number) {
  const supabase = await getSupabaseServerClient();
  let query = supabase.from("comments").select("id,content,created_at,user:profiles!comments_user_id_fkey(id,username,display_name,avatar_path)")
    .eq("event_id", eventId).is("deleted_at", null).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
  if (cursor) {
    const { createdAt, id } = decodeCommentCursor(cursor);
    query = query.or(`created_at.lt.${createdAt},and(created_at.eq.${createdAt},id.lt.${id})`);
  }
  const { data, error } = await query;
  if (error) throw error;
  const hasMore = data.length > limit;
  const page = hasMore ? data.slice(0, limit) : data;
  const items = page.map((comment) => {
    const user = Array.isArray(comment.user) ? comment.user[0] : comment.user;
    return {
      id: comment.id,
      content: comment.content,
      createdAt: comment.created_at,
      user: user && {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        avatarPath: user.avatar_path,
      },
    };
  });
  const last = items.at(-1);
  return { items, nextCursor: hasMore && last ? encodeCommentCursor(last.createdAt, last.id) : null };
}

export async function setFollow(userId: string, targetId: string, following: boolean) {
  if (following) return callRpc("follow_user", { p_follower_id: userId, p_following_id: targetId });
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", targetId);
  if (error) throw error;
  return { viewerIsFollowing: false };
}
