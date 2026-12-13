import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "@/test/fake-supabase";
import { getOrder } from "./orders";

const row = {
  id: "o1",
  status: "paid",
  total_kobo: 300000,
  created_at: "2026-12-13T10:00:00Z",
  vendors: { store_name: "Ada Snacks", whatsapp_number: "2348012345678" },
  order_items: [{ qty: 2, unit_price_kobo: 150000, products: { name: "Puff-puff" } }],
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getOrder", () => {
  it("maps an order with object-shaped embeds, including the store's WhatsApp number", async () => {
    const { client, calls } = fakeClient({ orders: { data: row } });
    expect(await getOrder(client, "o1")).toEqual({
      id: "o1",
      status: "paid",
      total_kobo: 300000,
      created_at: "2026-12-13T10:00:00Z",
      store_name: "Ada Snacks",
      store_whatsapp: "2348012345678",
      items: [{ name: "Puff-puff", qty: 2, unit_price_kobo: 150000 }],
    });
    expect(calls.orders).toContainEqual(["eq", "id", "o1"]);
  });

  it("handles array-shaped embeds", async () => {
    const { client } = fakeClient({
      orders: {
        data: {
          ...row,
          vendors: [{ store_name: "Ada Snacks", whatsapp_number: null }],
          order_items: [{ qty: 1, unit_price_kobo: 500, products: [{ name: "Zobo" }] }],
        },
      },
    });
    const o = await getOrder(client, "o1");
    expect(o?.store_name).toBe("Ada Snacks");
    expect(o?.store_whatsapp).toBeNull();
    expect(o?.items[0].name).toBe("Zobo");
  });

  it("falls back when the store or product embed is missing", async () => {
    const { client } = fakeClient({
      orders: { data: { ...row, vendors: null, order_items: [{ qty: 1, unit_price_kobo: 500, products: null }] } },
    });
    const o = await getOrder(client, "o1");
    expect(o?.store_name).toBe("");
    expect(o?.store_whatsapp).toBeNull();
    expect(o?.items[0].name).toBe("Item");
  });

  it("returns null when the order is not visible", async () => {
    const { client } = fakeClient({ orders: { data: null } });
    expect(await getOrder(client, "o1")).toBeNull();
  });

  it("throws a generic error and logs only the error code", async () => {
    const { client } = fakeClient({ orders: { error: { code: "42501", message: "secret detail" } } });
    await expect(getOrder(client, "o1")).rejects.toThrow("Could not load order");
    expect(console.error).toHaveBeenCalledWith("getOrder failed:", "42501");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret detail");
  });
});
