import { apiRequest, apiRequestEnvelope } from "@/lib/api-client";
import type {
  CommentListItemDto, CreateEventRequestDto, CreatedCommentDto, EndEventDto,
  EventCategory, EventDetailDto, EventMarkerDto, EventWriteDto, FollowStateDto,
  EventImageUploadDto, LikeStateDto, NearbyEventDto, UpdateEventRequestDto,
} from "@/types/api-contract";

export type MapBounds = { minLng: number; minLat: number; maxLng: number; maxLat: number };

export function getMapEvents(bounds: MapBounds, categories: EventCategory[], query: string, signal?: AbortSignal) {
  const params = new URLSearchParams({
    bbox: `${bounds.minLng},${bounds.minLat},${bounds.maxLng},${bounds.maxLat}`,
    limit: "200",
  });
  if (categories.length) params.set("categories", categories.join(","));
  if (query.trim()) params.set("q", query.trim());
  return apiRequest<EventMarkerDto[]>(`/api/v1/events?${params}`, { signal });
}

export function getNearbyEvents(latitude: number, longitude: number, categories: EventCategory[], signal?: AbortSignal) {
  const params = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), radius: "5000", limit: "100" });
  if (categories.length) params.set("categories", categories.join(","));
  return apiRequest<NearbyEventDto[]>(`/api/v1/events/nearby?${params}`, { signal });
}

export const getEventDetail = (id: string, signal?: AbortSignal) => apiRequest<EventDetailDto>(`/api/v1/events/${id}`, { signal });
export const createEvent = (input: CreateEventRequestDto) => apiRequest<EventWriteDto>("/api/v1/events", { method: "POST", body: input });
export const updateEvent = (id: string, input: UpdateEventRequestDto) => apiRequest<EventWriteDto>(`/api/v1/events/${id}`, { method: "PATCH", body: input });
export const deleteEvent = (id: string) => apiRequest<void>(`/api/v1/events/${id}`, { method: "DELETE" });
export const endEvent = (id: string) => apiRequest<EndEventDto>(`/api/v1/events/${id}/end`, { method: "POST" });
export function uploadEventImage(file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<EventImageUploadDto>("/api/v1/uploads/event-image", { method: "POST", body: form });
}
export const likeEvent = (id: string) => apiRequest<LikeStateDto>(`/api/v1/events/${id}/like`, { method: "PUT" });
export const unlikeEvent = (id: string) => apiRequest<void>(`/api/v1/events/${id}/like`, { method: "DELETE" });
export const followUser = (id: string) => apiRequest<FollowStateDto>(`/api/v1/users/${id}/follow`, { method: "PUT" });
export const unfollowUser = (id: string) => apiRequest<void>(`/api/v1/users/${id}/follow`, { method: "DELETE" });

export function getComments(eventId: string, cursor?: string | null, signal?: AbortSignal) {
  const params = new URLSearchParams({ limit: "20" });
  if (cursor) params.set("cursor", cursor);
  return apiRequestEnvelope<CommentListItemDto[]>(`/api/v1/events/${eventId}/comments?${params}`, { signal })
    .then((payload) => ({ data: payload.data, nextCursor: payload.meta.nextCursor ?? null }));
}

export const createComment = (eventId: string, content: string) => apiRequest<CreatedCommentDto>(`/api/v1/events/${eventId}/comments`, { method: "POST", body: { content } });
