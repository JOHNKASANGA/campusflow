import { describe, expect, it } from "vitest";
import { fakeClient } from "@/test/fake-supabase";
import { getMyProduct, listMyProducts } from "./products";

const base = {
  id: "p1",
  name: "Zobo",
  price_kobo: 50000,
  low_stock_threshold: 5,
  active: true,
  preorder: false,
  preorder_limit: null,
  ready_date: null,
};

describe("getMyProduct", () => {
  it("reads cost from an object embed and stock from the view", async () => {
    const { client, calls } = fakeClient({
      products: { data: { ...base, product_costs: { cost_price_kobo: 30000 } } },
      product_stock: { data: [{ product_id: "p1", stock: "12" }] },
    });
    expect(await getMyProduct(client, "v1", "p1")).toEqual({ ...base, cost_price_kobo: 30000, stock: 12, lowStock: false });
    expect(calls.products).toContainEqual(["eq", "vendor_id", "v1"]);
  });

  it("reads cost from an array embed and treats a missing cost row as 0", async () => {
    const arr = fakeClient({
      products: { data: { ...base, product_costs: [{ cost_price_kobo: 100 }] } },
      product_stock: { data: [] },
    });
    expect((await getMyProduct(arr.client, "v1", "p1"))?.cost_price_kobo).toBe(100);
    const none = fakeClient({ products: { data: { ...base, product_costs: null } }, product_stock: { data: [] } });
    const p = await getMyProduct(none.client, "v1", "p1");
    expect(p?.cost_price_kobo).toBe(0);
    expect(p?.stock).toBe(0);
    expect(p?.lowStock).toBe(true); // 0 <= threshold 5
  });

  it("flags low stock when stock equals the threshold, and filters by product id", async () => {
    const { client, calls } = fakeClient({
      products: { data: { ...base, product_costs: null } },
      product_stock: { data: [{ product_id: "p1", stock: 5 }] },
    });
    expect((await getMyProduct(client, "v1", "p1"))?.lowStock).toBe(true);
    expect(calls.products).toContainEqual(["eq", "id", "p1"]);
  });

  it("returns null for another vendor's or unknown product, and throws on error", async () => {
    expect(await getMyProduct(fakeClient({ products: { data: null } }).client, "v1", "p1")).toBeNull();
    await expect(getMyProduct(fakeClient({ products: { error: { code: "x" } } }).client, "v1", "p1")).rejects.toThrow(
      "Could not load product",
    );
  });
});

describe("listMyProducts", () => {
  it("merges stock by id and flags low stock at or below the threshold", async () => {
    const { client } = fakeClient({
      products: {
        data: [
          { ...base, id: "p1", product_costs: null },
          { ...base, id: "p2", product_costs: null },
        ],
      },
      product_stock: { data: [{ product_id: "p1", stock: 5 }, { product_id: "p2", stock: 6 }] },
    });
    const list = await listMyProducts(client, "v1");
    expect(list.map((p) => [p.id, p.stock, p.lowStock])).toEqual([
      ["p1", 5, true],
      ["p2", 6, false],
    ]);
  });

  it("throws a generic error when stock can't be loaded", async () => {
    const { client } = fakeClient({ products: { data: [{ ...base, product_costs: null }] }, product_stock: { error: { code: "x" } } });
    await expect(listMyProducts(client, "v1")).rejects.toThrow("Could not load stock");
  });
});
