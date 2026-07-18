import { ApiError } from "@/lib/api-error";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { callRpc } from "@/server/repositories/rpc";
import type { z } from "zod";
import type { createEventSchema, mapQuerySchema, nearbyQuerySchema, updateEventSchema } from "@/server/schemas/event";
import { EVENT_IMAGE_BUCKET } from "@/server/services/uploads";
import type { EventDetailDto, EventImageDto } from "@/types/api-contract";

type CreateInput = z.infer<typeof createEventSchema>;
type UpdateInput = z.infer<typeof updateEventSchema>;
type RawEventDetail = Omit<EventDetailDto, "images"> & {
  images: Array<Omit<EventImageDto, "publicUrl">>;
};

export async function createEvent(userId: string, input: CreateInput) {
  return callRpc("create_event", {
    p_creator_id: userId, p_title: input.title, p_description: input.description,
    p_category: input.category, p_longitude: input.location.longitude,
    p_latitude: input.location.latitude, p_address_label: input.addressLabel ?? null,
    p_start_at: input.startAt, p_end_at: input.endAt ?? null, p_image_paths: input.imagePaths,
  });
}

export async function updateEvent(userId: string, eventId: string, input: UpdateInput) {
  return callRpc("update_event", { p_actor_id: userId, p_event_id: eventId, p_patch: input });
}

export async function deleteEvent(userId: string, eventId: string) {
  await callRpc("delete_event", { p_actor_id: userId, p_event_id: eventId });
}

export async function endEvent(userId: string, eventId: string) {
  return callRpc("end_event", { p_actor_id: userId, p_event_id: eventId });
}

export async function getEvent(eventId: string, viewerId: string | null) {
  const result = await callRpc<Array<{ data: RawEventDetail }>>("get_event_detail", { p_event_id: eventId, p_viewer_id: viewerId });
  if (!result?.length) throw new ApiError(404, "EVENT_NOT_FOUND", "事件不存在");
  const detail = result[0].data;
  const supabase = await getSupabaseServerClient();
  return {
    ...detail,
    images: detail.images.map((image) => ({
      ...image,
      publicUrl: supabase.storage.from(EVENT_IMAGE_BUCKET).getPublicUrl(image.storagePath).data.publicUrl,
    })),
  };
}

export async function nearbyEvents(input: z.infer<typeof nearbyQuerySchema>) {
  return callRpc("nearby_events", {
    p_longitude: input.longitude, p_latitude: input.latitude, p_radius_meters: input.radius,
    p_categories: input.categories ?? null, p_result_limit: input.limit,
  });
}

export async function mapEvents(input: z.infer<typeof mapQuerySchema>) {
  const b = input.bbox;
  return callRpc("events_in_bbox", {
    p_min_lng: b.minLng, p_min_lat: b.minLat, p_max_lng: b.maxLng, p_max_lat: b.maxLat,
    p_categories: input.categories ?? null, p_query_text: input.q ?? null, p_result_limit: input.limit,
  });
}

export async function setLike(userId: string, eventId: string, liked: boolean) {
  if (liked) return callRpc("like_event", { p_user_id: userId, p_event_id: eventId });
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("event_likes").delete().eq("event_id", eventId).eq("user_id", userId);
  if (error) throw error;
  return { viewerLiked: false };
}
