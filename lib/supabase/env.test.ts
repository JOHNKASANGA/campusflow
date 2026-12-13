import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicSupabaseEnv } from "./env";

describe("getPublicSupabaseEnv", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns url and key when both are set", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    expect(getPublicSupabaseEnv()).toEqual({ url: "https://x.supabase.co", key: "sb_publishable_x" });
  });

  it("throws when the key is empty", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(() => getPublicSupabaseEnv()).toThrow(/Missing/);
  });
});
