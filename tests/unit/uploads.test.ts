import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-error";
import { MAX_EVENT_IMAGE_BYTES, validateEventImage } from "@/server/services/uploads";

describe("event image validation", () => {
  it.each([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
  ])("accepts %s", (mimeType, extension) => {
    expect(validateEventImage(new File([new Uint8Array([1])], "image", { type: mimeType }))).toBe(extension);
  });

  it("rejects empty, oversized and unsupported files with stable error codes", () => {
    expectApiError(new File([], "empty.png", { type: "image/png" }), "VALIDATION_ERROR");
    expectApiError(new File([new Uint8Array(MAX_EVENT_IMAGE_BYTES + 1)], "large.png", { type: "image/png" }), "FILE_TOO_LARGE");
    expectApiError(new File([new Uint8Array([1])], "vector.svg", { type: "image/svg+xml" }), "FILE_TYPE_UNSUPPORTED");
  });
});

function expectApiError(file: File, code: ApiError["code"]) {
  try {
    validateEventImage(file);
    throw new Error("Expected validation to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe(code);
  }
}
