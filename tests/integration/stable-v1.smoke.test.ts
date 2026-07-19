import { afterAll, describe, expect, it } from "vitest";

const config = {
  baseUrl: process.env.SMOKE_BASE_URL,
  email: process.env.SMOKE_EMAIL,
  password: process.env.SMOKE_PASSWORD,
  targetUserId: process.env.SMOKE_TARGET_USER_ID,
  targetEmail: process.env.SMOKE_TARGET_EMAIL,
  targetPassword: process.env.SMOKE_TARGET_PASSWORD,
  vercelBypassSecret: process.env.SMOKE_VERCEL_BYPASS_SECRET,
};

const enabled = [config.baseUrl, config.email, config.password, config.targetUserId].every(Boolean);

function httpClient(baseUrl: string, vercelBypassSecret?: string) {
  const cookies = new Map<string, string>();

  return async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (vercelBypassSecret) headers.set("x-vercel-protection-bypass", vercelBypassSecret);
    if (cookies.size) headers.set("cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "));
    const timeoutSignal = AbortSignal.timeout(12_000);
    const signal = init.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers, signal, redirect: "manual" });
    const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
    for (const item of getSetCookie?.call(response.headers) ?? []) {
      const [pair] = item.split(";", 1);
      const separator = pair.indexOf("=");
      if (separator > 0) cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response;
  };
}

async function body(response: Response) {
  return response.status === 204 ? null : response.json();
}

describe.skipIf(!enabled).sequential("Stable v1 real Supabase smoke", () => {
  const request = httpClient(config.baseUrl!, config.vercelBypassSecret);
  const json = (value: unknown): RequestInit => ({
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value),
  });
  let eventId: string | undefined;
  let cleanedUp = false;

  function requireEventId() {
    if (!eventId) throw new Error("Event smoke phase did not create an event");
    return eventId;
  }

  it("Auth: logs in and establishes the cookie session", async () => {
    const login = await request("/api/v1/auth/login", json({ email: config.email, password: config.password }));
    expect(login.status).toBe(200);
  }, 30_000);

  it("Event: uploads an image and covers create, update, detail and nearby", async () => {
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const imageForm = new FormData();
    imageForm.set("file", new File([
      Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]),
    ], "smoke.png", { type: "image/png" }));
    const upload = await request("/api/v1/uploads/event-image", { method: "POST", body: imageForm });
    expect(upload.status).toBe(201);
    const uploaded = await body(upload) as { data: { storagePath: string; publicUrl: string; size: number } };
    expect(uploaded.data.storagePath).toMatch(/^events\/[0-9a-f-]+\/[0-9a-f-]+\.png$/);
    expect(uploaded.data.publicUrl).toContain("/event-images/");

    const create = await request("/api/v1/events", json({
      title: "Stable v1 smoke event",
      description: "Temporary integration test event",
      category: "event",
      location: { longitude: 121.4737, latitude: 31.2304 },
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      imagePaths: [uploaded.data.storagePath],
    }));
    expect(create.status).toBe(201);
    const created = await body(create) as { data: { id: string; imagePaths: string[] } };
    expect(created.data.imagePaths).toEqual([uploaded.data.storagePath]);
    eventId = created.data.id;

    const invalidPatch = await request(`/api/v1/events/${eventId}`, {
      ...json({ startAt: new Date(end.getTime() + 60_000).toISOString() }),
      method: "PATCH",
    });
    expect(invalidPatch.status).toBe(400);
    expect((await body(invalidPatch) as { error: { code: string } }).error.code).toBe("EVENT_TIME_INVALID");

    const validPatch = await request(`/api/v1/events/${eventId}`, {
      ...json({ title: "Stable v1 smoke event updated" }),
      method: "PATCH",
    });
    expect(validPatch.status).toBe(200);

    const detailResponse = await request(`/api/v1/events/${eventId}`);
    expect(detailResponse.status).toBe(200);
    const detail = await body(detailResponse) as { data: {
      creator: { username: string; avatarPath: string | null };
      images: Array<{ storagePath: string; publicUrl: string }>;
      viewerIsFollowing: boolean;
      likeCount: number;
      commentCount: number;
    } };
    expect(detail.data.creator.username).toBeTruthy();
    expect(detail.data.creator).toHaveProperty("avatarPath");
    expect(detail.data.images).toHaveLength(1);
    expect(detail.data.images[0].storagePath).toBe(uploaded.data.storagePath);
    expect(detail.data.images[0].publicUrl).toBe(uploaded.data.publicUrl);
    expect(detail.data.viewerIsFollowing).toBe(false);
    expect(detail.data.likeCount).toBe(0);
    expect(detail.data.commentCount).toBe(0);
    expect((await request("/api/v1/events/nearby?latitude=31.2304&longitude=121.4737&radius=500")).status).toBe(200);
    expect((await request("/api/v1/events?bbox=121.46,31.22,121.49,31.24")).status).toBe(200);
  }, 30_000);

  it("Social: covers like, comment deletion, cursor validation and follow", async () => {
    const id = requireEventId();
    expect((await request(`/api/v1/events/${id}/like`, { method: "PUT" })).status).toBe(200);
    const likedDetail = await body(await request(`/api/v1/events/${id}`)) as { data: { likeCount: number; viewerLiked: boolean } };
    expect(likedDetail.data.likeCount).toBe(1);
    expect(likedDetail.data.viewerLiked).toBe(true);
    expect((await request(`/api/v1/events/${id}/like`, { method: "DELETE" })).status).toBe(204);

    const createComment = await request(`/api/v1/events/${id}/comments`, json({ content: "Smoke comment" }));
    expect(createComment.status).toBe(201);
    const comment = await body(createComment) as { data: { id: string } };
    const commentedDetail = await body(await request(`/api/v1/events/${id}`)) as { data: { commentCount: number } };
    expect(commentedDetail.data.commentCount).toBe(1);
    expect((await request(`/api/v1/events/${id}/comments?limit=20`)).status).toBe(200);
    const invalidCursor = await request(`/api/v1/events/${id}/comments?cursor=not-a-server-cursor`);
    expect(invalidCursor.status).toBe(400);
    expect((await body(invalidCursor) as { error: { code: string } }).error.code).toBe("VALIDATION_ERROR");

    if (config.targetEmail && config.targetPassword) {
      const otherUser = httpClient(config.baseUrl!, config.vercelBypassSecret);
      const otherLogin = await otherUser("/api/v1/auth/login", json({ email: config.targetEmail, password: config.targetPassword }));
      expect(otherLogin.status).toBe(200);
      const forbiddenDelete = await otherUser(`/api/v1/comments/${comment.data.id}`, { method: "DELETE" });
      expect(forbiddenDelete.status).toBe(403);
      expect((await body(forbiddenDelete) as { error: { code: string } }).error.code).toBe("FORBIDDEN");
      expect((await otherUser("/api/v1/auth/logout", { method: "POST" })).status).toBe(204);
    }

    expect((await request(`/api/v1/comments/${comment.data.id}`, { method: "DELETE" })).status).toBe(204);
    expect((await request(`/api/v1/comments/${comment.data.id}`, { method: "DELETE" })).status).toBe(204);
    const deletedCommentDetail = await body(await request(`/api/v1/events/${id}`)) as { data: { commentCount: number } };
    expect(deletedCommentDetail.data.commentCount).toBe(0);

    expect((await request(`/api/v1/users/${config.targetUserId}/follow`, { method: "PUT" })).status).toBe(200);
    expect((await request(`/api/v1/users/${config.targetUserId}/follow`, { method: "DELETE" })).status).toBe(204);
    expect((await request(`/api/v1/events/${id}/end`, { method: "POST" })).status).toBe(200);
  }, 30_000);

  it("Cleanup: deletes the temporary event and logs out", async () => {
    expect((await request(`/api/v1/events/${requireEventId()}`, { method: "DELETE" })).status).toBe(204);
    expect((await request("/api/v1/auth/logout", { method: "POST" })).status).toBe(204);
    cleanedUp = true;
  }, 30_000);

  afterAll(async () => {
    if (cleanedUp) return;
    if (eventId) await request(`/api/v1/events/${eventId}`, { method: "DELETE" }).catch(() => undefined);
    await request("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
  }, 30_000);
});
