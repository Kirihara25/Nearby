import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, errorMessage, FrontendApiError } from "@/lib/api-client";
import { categoryMeta, compactId, statusLabel } from "@/features/events/event-meta";
import { validateEventImage } from "@/features/events/image-validation";
import { eventsToFeatureCollection } from "@/features/map/map-geojson";
import { CATEGORY_ICON_EXPRESSION, CATEGORY_ICON_NAMES } from "@/features/map/marker-icons";
import { authSubmitError } from "@/features/auth/auth-api";

describe("frontend API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("unwraps a successful API envelope and includes credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { value: 7 }, error: null, meta: { requestId: "req_1" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiRequest<{ value: number }>("/api/v1/example")).resolves.toEqual({ value: 7 });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/example", expect.objectContaining({ credentials: "include" }));
  });

  it("does not parse a 204 response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(apiRequest<void>("/api/v1/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("preserves stable API error codes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: null, error: { code: "EVENT_NOT_ACTIVE", message: "ended" }, meta: { requestId: "req_2" } }), { status: 409 })));
    await expect(apiRequest("/api/v1/example")).rejects.toMatchObject({ code: "EVENT_NOT_ACTIVE", requestId: "req_2" });
    expect(errorMessage(new FrontendApiError(409, "EVENT_NOT_ACTIVE", "ended"))).toContain("已经结束");
  });

  it("uses a non-enumerating message for failed login credentials", () => {
    expect(authSubmitError(new FrontendApiError(401, "AUTH_REQUIRED", "server auth message"), "login")).toBe("邮箱或密码错误");
    expect(authSubmitError(new FrontendApiError(401, "AUTH_REQUIRED", "server auth message"), "register")).toBe("请先登录后再继续");
  });

  it("sends multipart bodies without overriding the browser boundary", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: {}, error: null, meta: { requestId: "req_upload" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const body = new FormData();
    body.append("file", new Blob(["image"], { type: "image/png" }), "event.png");
    await apiRequest("/api/v1/uploads/event-image", { method: "POST", body });
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(request.body).toBe(body);
    expect(new Headers(request.headers).has("content-type")).toBe(false);
  });
});

describe("map clustering data", () => {
  it("converts events into one GeoJSON feature collection", () => {
    const collection = eventsToFeatureCollection([{ id: "evt_1", title: "夜市", category: "food", longitude: 121.48, latitude: 31.22, startAt: "2026-07-17T10:00:00Z", endAt: null, thumbnailPath: null }]);
    expect(collection.features).toHaveLength(1);
    expect(collection.features[0].geometry.coordinates).toEqual([121.48, 31.22]);
    expect(collection.features[0].properties.category).toBe("food");
  });

  it("defines a distinct symbol image for every marker category", () => {
    expect(new Set(Object.values(CATEGORY_ICON_NAMES)).size).toBe(6);
    expect(CATEGORY_ICON_EXPRESSION).toContain(CATEGORY_ICON_NAMES.music);
    expect(CATEGORY_ICON_EXPRESSION).toContain(CATEGORY_ICON_NAMES.food);
    expect(CATEGORY_ICON_EXPRESSION).toContain(CATEGORY_ICON_NAMES.traffic);
  });
});

describe("event image validation", () => {
  it("enforces MIME type and the 5MB limit", () => {
    expect(validateEventImage({ type: "image/webp", size: 5 * 1024 * 1024 })).toBeNull();
    expect(validateEventImage({ type: "image/gif", size: 1024 })).toContain("JPEG");
    expect(validateEventImage({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toContain("5MB");
  });
});

describe("event presentation helpers", () => {
  it("covers all stable categories and statuses used by the UI", () => {
    expect(categoryMeta.exhibition.label).toBe("展览");
    expect(statusLabel("expired")).toBe("已过期");
    expect(compactId("12345678-1234-1234-1234-123456789012")).toBe("123456…9012");
  });
});
