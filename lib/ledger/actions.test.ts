import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const insert = vi.fn();
const requireVendor = vi.fn();
const getMyStore = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireVendor: () => requireVendor() }));
vi.mock("@/lib/marketplace/stores", () => ({ getMyStore: (...a: unknown[]) => getMyStore(...a) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { addExpense } = await import("./actions");

function form(fields: Record<string, string>) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
  return fd;
}
const today = new Date().toISOString().slice(0, 10);

beforeEach(() => {
  [insert, requireVendor, getMyStore].forEach((f) => f.mockReset());
  insert.mockResolvedValue({ error: null });
  requireVendor.mockResolvedValue({ supabase: { from: () => ({ insert }) }, user: { id: "u1" } });
  getMyStore.mockResolvedValue({ id: "store-1" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("addExpense", () => {
  it("inserts an expense for the session's store, ignoring a vendor_id or type from the form", async () => {
    await expect(
      addExpense({}, form({ amount: "2500", description: "Packaging", entryDate: today, vendor_id: "x", type: "sale" })),
    ).rejects.toMatchObject({ to: "/vendor" });
    expect(insert).toHaveBeenCalledWith({
      vendor_id: "store-1",
      type: "expense",
      amount_kobo: 250000,
      description: "Packaging",
      entry_date: today,
    });
  });

  it("returns the validation error without writing", async () => {
    const r = await addExpense({}, form({ amount: "0", description: "Packaging", entryDate: today }));
    expect(r.error).toMatch(/amount/);
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database refuses", async () => {
    insert.mockResolvedValue({ error: { code: "42501", message: "rls" } });
    const r = await addExpense({}, form({ amount: "10", description: "Gas", entryDate: today }));
    expect(r.error).toBe("Could not save the expense. Try again.");
  });
});

describe("addExpense without a store", () => {
  it("sends a vendor with no store to /vendor without writing", async () => {
    getMyStore.mockResolvedValue(null);
    await expect(addExpense({}, form({ amount: "10", description: "Gas", entryDate: today }))).rejects.toMatchObject({
      to: "/vendor",
    });
    expect(insert).not.toHaveBeenCalled();
  });
});
