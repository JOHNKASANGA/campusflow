import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const rpc = vi.fn();
const requireVendor = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireVendor: () => requireVendor() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { markDelivered } = await import("./vendor-actions");
const OID = "00000000-0000-4000-8000-0000000000a9";

function form(orderId: string) {
  const fd = new FormData();
  fd.set("orderId", orderId);
  return fd;
}

beforeEach(() => {
  rpc.mockReset();
  requireVendor.mockReset();
  requireVendor.mockResolvedValue({ supabase: { rpc } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("markDelivered", () => {
  it("calls fulfil_order and returns to the dashboard on success", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await expect(markDelivered({}, form(OID))).rejects.toMatchObject({ to: "/vendor" });
    expect(rpc).toHaveBeenCalledWith("fulfil_order", { p_order_id: OID });
  });

  it("explains when the order is not a paid order from this store", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    expect((await markDelivered({}, form(OID))).error).toMatch(/Only paid orders/);
  });

  it("refuses a bad id without calling the database, and hides database errors", async () => {
    expect((await markDelivered({}, form("nope"))).error).toBe("Order not found.");
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: null, error: { code: "57014" } });
    expect((await markDelivered({}, form(OID))).error).toBe("Could not update the order. Try again.");
  });
});
