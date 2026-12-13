import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const upsert = vi.fn();
const requireVendor = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireVendor: () => requireVendor() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { saveStore } = await import("./actions");

function form(fields: Record<string, string>) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
  return fd;
}

beforeEach(() => {
  upsert.mockReset();
  requireVendor.mockReset();
  requireVendor.mockResolvedValue({ supabase: { from: () => ({ upsert }) }, user: { id: "v1" } });
});

describe("saveStore", () => {
  it("blocks non-vendors before touching the database", async () => {
    requireVendor.mockImplementation(async () => {
      throw new RedirectError("/");
    });
    await expect(saveStore({}, form({ storeName: "Ada" }))).rejects.toMatchObject({ to: "/" });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("upserts the store for the logged-in vendor and redirects", async () => {
    upsert.mockResolvedValue({ error: null });
    await expect(
      saveStore({}, form({ storeName: "Ada Snacks", whatsappNumber: "08012345678", owner_id: "someone-else" })),
    ).rejects.toMatchObject({ to: "/vendor" });
    expect(upsert).toHaveBeenCalledWith(
      { owner_id: "v1", store_name: "Ada Snacks", whatsapp_number: "2348012345678" },
      { onConflict: "owner_id" },
    );
  });

  it("returns the validation error without writing", async () => {
    const r = await saveStore({}, form({ storeName: "A" }));
    expect(r.error).toMatch(/2–60/);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database rejects the write", async () => {
    upsert.mockResolvedValue({ error: { message: "violates row-level security policy" } });
    const r = await saveStore({}, form({ storeName: "Ada Snacks" }));
    expect(r.error).toBe("Could not save the store. Try again.");
  });
});
