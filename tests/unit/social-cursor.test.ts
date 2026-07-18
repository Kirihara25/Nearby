import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-error";
import { decodeCommentCursor, encodeCommentCursor } from "@/server/services/social";
import { commentsQuerySchema } from "@/server/schemas/social";

describe("comment cursor", () => {
  const createdAt = "2026-07-17T08:09:10.123Z";
  const id = "550e8400-e29b-41d4-a716-446655440000";

  it("round-trips the stable createdAt and id key", () => {
    expect(decodeCommentCursor(encodeCommentCursor(createdAt, id))).toEqual({ createdAt, id });
  });

  it.each([
    "not-a-server-cursor",
    Buffer.from(`${createdAt}|not-a-uuid`).toString("base64url"),
    `${encodeCommentCursor(createdAt, id)}=`,
  ])("rejects a malformed or non-canonical cursor", (cursor) => {
    expect(() => decodeCommentCursor(cursor)).toThrow(ApiError);
  });

  it("rejects cursors outside the accepted request range", () => {
    expect(() => commentsQuerySchema.parse({ cursor: "a".repeat(513), limit: "20" })).toThrow();
    expect(() => commentsQuerySchema.parse({ cursor: "bad+character", limit: "20" })).toThrow();
    expect(() => commentsQuerySchema.parse({ limit: "51" })).toThrow();
  });
});
