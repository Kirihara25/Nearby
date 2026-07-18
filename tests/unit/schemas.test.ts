import { describe, expect, it } from "vitest";
import { createEventSchema, mapQuerySchema, nearbyQuerySchema, updateEventSchema } from "@/server/schemas/event";
import { registerSchema } from "@/server/schemas/auth";

describe("API validation", () => {
  it("accepts a valid registration", () => {
    const result = registerSchema.parse({ username: "nearby_user", email: "USER@example.com", password: "correct-horse" });
    expect(result.email).toBe("user@example.com");
  });

  it("rejects invalid coordinates", () => {
    expect(() => nearbyQuerySchema.parse({ latitude: "91", longitude: "121", radius: "500" })).toThrow();
  });

  it("rejects an end time before start time", () => {
    expect(() => createEventSchema.parse({
      title: "活动", description: "描述", category: "music",
      location: { longitude: 121.47, latitude: 31.23 },
      startAt: "2026-07-18T14:00:00Z", endAt: "2026-07-18T10:00:00Z", imagePaths: [],
    })).toThrow();
  });

  it("limits MVP events to one image", () => {
    expect(() => createEventSchema.parse({
      title: "活动", description: "描述", category: "music",
      location: { longitude: 121.47, latitude: 31.23 }, startAt: "2026-07-18T10:00:00Z",
      imagePaths: ["events/a/1.webp", "events/a/2.webp"],
    })).toThrow();
  });

  it("does not clear images when an update omits imagePaths", () => {
    expect(updateEventSchema.parse({ title: "Updated title" })).toEqual({ title: "Updated title" });
  });

  it("rejects unknown map categories", () => {
    expect(() => mapQuerySchema.parse({ bbox: "121,31,122,32", categories: "music,unknown" })).toThrow();
  });
});
