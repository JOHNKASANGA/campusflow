import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "@/test/fake-supabase";
import { listStoreOrders } from "./vendor-orders";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listStoreOrders", () => {
  it("asks for this store's paid/delivered/flagged orders, newest first, max 20", async () => {
    const { client, calls } = fakeClient({ orders: { data: [] } });
    await listStoreOrders(client, "v1");
    expect(calls.orders).toEqual(
      expect.arrayContaining([
        ["eq", "vendor_id", "v1"],
        ["or", "status.in.(paid,fulfilled),needs_attention.eq.true"],
        ["order", "created_at", { ascending: false }],
        ["limit", 20],
      ]),
    );
  });

  it("maps rows and product names (object, array or missing embed)", async () => {
    const { client } = fakeClient({
      orders: {
        data: [
          {
            id: "o1",
            status: "paid",
            total_kobo: 1000,
            created_at: "2026-12-13T10:00:00Z",
            needs_attention: false,
            order_items: [
              { qty: 2, products: { name: "Zobo" } },
              { qty: 1, products: [{ name: "Chin-chin" }] },
              { qty: 3, products: null },
            ],
          },
        ],
      },
    });
    const [o] = await listStoreOrders(client, "v1");
    expect(o.items).toEqual([
      { name: "Zobo", qty: 2 },
      { name: "Chin-chin", qty: 1 },
      { name: "Item", qty: 3 },
    ]);
    expect(o.needs_attention).toBe(false);
  });

  it("returns an empty list for no data and throws a generic error on failure", async () => {
    expect(await listStoreOrders(fakeClient({ orders: { data: null } }).client, "v1")).toEqual([]);
    await expect(listStoreOrders(fakeClient({ orders: { error: { code: "500" } } }).client, "v1")).rejects.toThrow(
      "Could not load orders",
    );
  });

  it("returns the customer's contact snapshot, and nulls for older orders without it", async () => {
    const order = { id: "o1", status: "paid", total_kobo: 1, created_at: "x", needs_attention: false, order_items: [] };
    const { client, calls } = fakeClient({
      orders: { data: [{ ...order, customer_name: "Tolu A", customer_phone: "08031234567" }, { ...order, id: "o2" }] },
    });
    const [a, b] = await listStoreOrders(client, "v1");
    expect([a.customer_name, a.customer_phone]).toEqual(["Tolu A", "08031234567"]);
    expect([b.customer_name, b.customer_phone]).toEqual([null, null]);
    expect(String(calls.orders.find((c) => c[0] === "select")?.[1])).toContain("customer_name, customer_phone");
  });
});
