import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => createClient() }));
vi.mock("next/navigation", () => ({
  unstable_rethrow: () => {},
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { requireUser, requireVendor, getViewer } = await import("./session");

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

describe("getViewer", () => {
  beforeEach(() => {
    createClient.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("returns null when nobody is logged in", async () => {
    createClient.mockResolvedValue(fakeSupabase(null));
    expect(await getViewer()).toBeNull();
  });

  it("returns the vendor role", async () => {
    createClient.mockResolvedValue(fakeSupabase({ id: "u1" }, "vendor"));
    expect(await getViewer()).toEqual({ userId: "u1", role: "vendor" });
  });

  it("returns the customer role", async () => {
    createClient.mockResolvedValue(fakeSupabase({ id: "u1" }, "customer"));
    expect(await getViewer()).toEqual({ userId: "u1", role: "customer" });
  });

  it("keeps the user logged in with role null when the profile is missing", async () => {
    createClient.mockResolvedValue(fakeSupabase({ id: "u1" }));
    expect(await getViewer()).toEqual({ userId: "u1", role: null });
  });

  it("keeps the user with role null when the profile query throws", async () => {
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
      from: () => {
        throw new Error("db down");
      },
    });
    expect(await getViewer()).toEqual({ userId: "u1", role: null });
  });

  it("treats an auth error as logged out", async () => {
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: new Error("bad jwt") }) },
    });
    expect(await getViewer()).toBeNull();
  });

  it("treats a client creation failure (missing env) as logged out", async () => {
    createClient.mockRejectedValue(new Error("missing env"));
    expect(await getViewer()).toBeNull();
  });
});
