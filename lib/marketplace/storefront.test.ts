import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { availableToOrder, formatDay, getStorefront, listStores } from "./storefront";

const STORE = { id: "s1", store_name: "Ada Snacks", whatsapp_number: "2348012345678" };

// Minimal fake of the query builder: every chain method returns itself, awaiting gives `result`.
function query(result: unknown, calls: unknown[][] = []) {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) {
    q[m] = (...args: unknown[]) => {
      calls.push([m, ...args]);
      return q;
    };
  }
  q.maybeSingle = async () => result;
  q.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return q;
}

function fakeClient(opts: {
  store?: unknown;
  products?: unknown[];
  stock?: unknown[];
  productCalls?: unknown[][];
  rpc?: ReturnType<typeof vi.fn>;
}) {
  const rpc = opts.rpc ?? vi.fn(async () => ({ data: opts.stock ?? [], error: null }));
  return {
    from: (table: string) =>
      table === "vendors"
        ? query({ data: opts.store ?? null, error: null })
        : query({ data: opts.products ?? [], error: null }, opts.productCalls),
    rpc,
  } as unknown as SupabaseClient & { rpc: typeof rpc };
}

describe("getStorefront", () => {
  it("returns null for an unknown store without loading products", async () => {
    const rpc = vi.fn();
    expect(await getStorefront(fakeClient({ store: null, rpc }), "s1")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("asks only for active products of that store and merges stock by id", async () => {
    const productCalls: unknown[][] = [];
    const client = fakeClient({
      store: STORE,
      products: [
        { id: "p1", name: "Rice", price_kobo: 150000, preorder: false, preorder_limit: null, ready_date: null },
        { id: "p2", name: "Beans", price_kobo: 90000, preorder: false, preorder_limit: null, ready_date: null },
        { id: "p3", name: "Cake", price_kobo: 500000, preorder: true, preorder_limit: 10, ready_date: "2099-12-18" },
      ],
      stock: [
        { product_id: "p2", stock: "4" },
        { product_id: "p3", stock: "-3" },
      ],
      productCalls,
    });
    const r = await getStorefront(client, "s1");
    expect(productCalls).toContainEqual(["eq", "vendor_id", "s1"]);
    expect(productCalls).toContainEqual(["eq", "active", true]);
    expect(r?.products).toEqual([
      { id: "p1", name: "Rice", price_kobo: 150000, preorder: false, preorder_limit: null, ready_date: null, stock: 0, available: 0 },
      { id: "p2", name: "Beans", price_kobo: 90000, preorder: false, preorder_limit: null, ready_date: null, stock: 4, available: 4 },
      // 3 already owed, limit 10 → 7 more can be pre-ordered
      { id: "p3", name: "Cake", price_kobo: 500000, preorder: true, preorder_limit: 10, ready_date: "2099-12-18", stock: -3, available: 7 },
    ]);
    expect(client.rpc).toHaveBeenCalledWith("storefront_stock", { product_ids: ["p1", "p2", "p3"] });
  });

  it("skips the stock call when the store has no products", async () => {
    const rpc = vi.fn();
    const r = await getStorefront(fakeClient({ store: STORE, products: [], rpc }), "s1");
    expect(r?.products).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("throws a generic error when the stock call fails", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: "permission denied for function" } }));
    const client = fakeClient({ store: STORE, products: [{ id: "p1", name: "Rice", price_kobo: 1 }], rpc });
    await expect(getStorefront(client, "s1")).rejects.toThrow("Could not load stock");
  });
});

describe("listStores", () => {
  it("returns the stores list", async () => {
    const client = { from: () => query({ data: [{ id: "s1", store_name: "Ada" }], error: null }) } as unknown as SupabaseClient;
    expect(await listStores(client)).toEqual([{ id: "s1", store_name: "Ada" }]);
  });
});

describe("storefront error branches", () => {
  const failing = { data: null, error: { code: "x" } };
  const client = (tables: Record<string, unknown>) =>
    ({ from: (t: string) => query(tables[t] ?? { data: null, error: null }), rpc: vi.fn() }) as unknown as SupabaseClient;

  it("throws generic errors when the store, products or list query fails", async () => {
    await expect(getStorefront(client({ vendors: failing }), "s1")).rejects.toThrow("Could not load store");
    await expect(
      getStorefront(client({ vendors: { data: STORE, error: null }, products: failing }), "s1"),
    ).rejects.toThrow("Could not load products");
    await expect(listStores(client({ vendors: failing }))).rejects.toThrow("Could not load stores");
  });
});

describe("availableToOrder", () => {
  it("is stock when pre-orders are off, never below 0", () => {
    expect(availableToOrder(4, false, 10)).toBe(4);
    expect(availableToOrder(-2, false, null)).toBe(0);
  });

  it("adds the pre-order allowance, net of units already owed", () => {
    expect(availableToOrder(0, true, 10)).toBe(10);
    expect(availableToOrder(5, true, 10)).toBe(15);
    expect(availableToOrder(-10, true, 10)).toBe(0);
    expect(availableToOrder(-12, true, 10)).toBe(0);
  });
});

describe("formatDay", () => {
  it("formats a date without shifting the day", () => {
    expect(formatDay("2026-12-18")).toBe("18 Dec");
    expect(formatDay("2027-01-01")).toBe("1 Jan");
  });
});

describe("storefront ready date", () => {
  it("hides a ready date that has already passed", async () => {
    const client = fakeClient({
      store: STORE,
      products: [{ id: "p1", name: "Cake", price_kobo: 1, preorder: true, preorder_limit: 5, ready_date: "2026-01-02" }],
      stock: [{ product_id: "p1", stock: "0" }],
    });
    const r = await getStorefront(client, "s1");
    expect(r?.products[0].ready_date).toBeNull();
    expect(r?.products[0].available).toBe(5);
  });
});
