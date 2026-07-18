import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";
import { callRpc } from "@/server/repositories/rpc";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({ rpc: mocks.rpc }),
}));

describe("RPC error contract", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("maps a missing comment without misreporting an event error", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "COMMENT_NOT_FOUND" } });

    await expect(callRpc("delete_comment", {})).rejects.toMatchObject<Partial<ApiError>>({
      status: 404,
      code: "COMMENT_NOT_FOUND",
    });
  });
});
