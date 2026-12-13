import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => createClient() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { requireUser, requireVendor } = await import("./session");

function fakeSupabase(user: { id: string } | null, role?: string) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: role ? { role, full_name: "Ada" } : null }) }) }),
    }),
  };
}

describe("requireUser", () => {
  beforeEach(() => {
    createClient.mockReset();
  });

  it("redirects to /login when nobody is logged in", async () => {
    createClient.mockResolvedValue(fakeSupabase(null));
    await expect(requireUser()).rejects.toMatchObject({ to: "/login" });
  });
});

describe("requireVendor", () => {
  beforeEach(() => {
    createClient.mockReset();
  });

  it("lets a vendor through", async () => {
    createClient.mockResolvedValue(fakeSupabase({ id: "u1" }, "vendor"));
    const r = await requireVendor();
    expect(r.user.id).toBe("u1");
    expect(r.profile?.role).toBe("vendor");
  });

  it("sends a customer to /", async () => {
    createClient.mockResolvedValue(fakeSupabase({ id: "u2" }, "customer"));
    await expect(requireVendor()).rejects.toMatchObject({ to: "/" });
  });

  it("sends a user with no profile row to /", async () => {
    createClient.mockResolvedValue(fakeSupabase({ id: "u3" }));
    await expect(requireVendor()).rejects.toMatchObject({ to: "/" });
  });
});
