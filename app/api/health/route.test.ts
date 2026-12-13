import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => createClient() }));

const { GET } = await import("./route");

function clientReturning(result: { error: unknown }) {
  return { from: () => ({ select: () => ({ limit: async () => result }) }) };
}

describe("GET /api/health", () => {
  beforeEach(() => { createClient.mockReset(); });

  it("returns 200 {db:'ok'} when the database answers", async () => {
    createClient.mockResolvedValue(clientReturning({ error: null }));
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ db: "ok" });
  });

  it("returns 503 {db:'down'} when the database errors", async () => {
    createClient.mockResolvedValue(clientReturning({ error: { message: "boom" } }));
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ db: "down" });
  });

  it("returns exactly {db:'down'} when the client cannot be created", async () => {
    createClient.mockImplementation(async () => {
      throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL secret detail");
    });
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.text()).toBe('{"db":"down"}');
  });
});
