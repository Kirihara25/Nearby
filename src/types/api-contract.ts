/** Stable Nearby API v1 contract. Do not change without versioning docs/API Design.md. */
export type EventCategory = "event" | "music" | "food" | "exhibition" | "traffic" | "other";
export type EffectiveEventStatus = "active" | "ended" | "expired" | "deleted";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "EVENT_NOT_FOUND"
  | "EVENT_NOT_ACTIVE"
  | "EVENT_TIME_INVALID"
  | "LOCATION_INVALID"
  | "COMMENT_NOT_FOUND"
  | "USER_NOT_FOUND"
  | "USERNAME_TAKEN"
  | "EMAIL_TAKEN"
  | "CANNOT_FOLLOW_SELF"
  | "FILE_TOO_LARGE"
  | "FILE_TYPE_UNSUPPORTED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ApiMeta {
  requestId: string;
  nextCursor?: string | null;
}

export interface ApiSuccess<T> {
  data: T;
  error: null;
  meta: ApiMeta;
}

export interface ApiFailure {
  data: null;
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
  meta: ApiMeta;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface LocationDto {
  longitude: number;
  latitude: number;
}

export interface ProfileDto {
  id: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  bio: string | null;
}

export interface RegisterRequestDto {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface RegisterResponseDto {
  user: { id: string; email: string };
  session: { expiresAt: number } | null;
}

export interface LoginResponseDto {
  user: {
    id: string;
    email: string;
    profile: ProfileDto;
  };
  session: { expiresAt: number };
}

export interface EventMarkerDto {
  id: string;
  title: string;
  category: EventCategory;
  longitude: number;
  latitude: number;
  startAt: string;
  endAt: string | null;
  thumbnailPath: string | null;
}

export interface NearbyEventDto extends EventMarkerDto {
  distanceMeters: number;
}

export interface CreateEventRequestDto {
  title: string;
  description: string;
  category: EventCategory;
  location: LocationDto;
  addressLabel?: string | null;
  startAt: string;
  endAt?: string | null;
  imagePaths?: string[];
}

export type UpdateEventRequestDto = Partial<CreateEventRequestDto>;

export interface EventWriteDto {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  category: EventCategory;
  status: "active";
  location: LocationDto;
  addressLabel: string | null;
  startAt: string;
  endAt: string | null;
  imagePaths: string[];
}

export interface EventDetailDto {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  category: EventCategory;
  effectiveStatus: EffectiveEventStatus;
  location: LocationDto;
  addressLabel: string | null;
  startAt: string;
  endAt: string | null;
  likeCount: number;
  commentCount: number;
  viewerLiked: boolean;
  viewerIsFollowing: boolean;
  creator: EventCreatorDto;
  images: EventImageDto[];
}

export interface EventCreatorDto {
  id: string;
  username: string;
  avatarPath: string | null;
}

export interface EventImageDto {
  id: string;
  storagePath: string;
  publicUrl: string;
  sortOrder: number;
  altText: string | null;
  width: number | null;
  height: number | null;
}

export interface EventImageUploadDto {
  storagePath: string;
  publicUrl: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  size: number;
}

export type CommentAuthorDto = Pick<ProfileDto, "id" | "username" | "displayName" | "avatarPath">;

export interface CommentListItemDto {
  id: string;
  content: string;
  createdAt: string;
  user: CommentAuthorDto | null;
}

export interface CreatedCommentDto {
  id: string;
  eventId: string;
  userId: string;
  content: string;
  createdAt: string;
}

export interface EndEventDto {
  id: string;
  status: "ended";
  endedAt: string;
}

export interface LikeStateDto { viewerLiked: boolean }
export interface FollowStateDto { viewerIsFollowing: boolean }
