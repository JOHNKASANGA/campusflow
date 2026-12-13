import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getStorefront, listStores } from "./storefront";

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
        { id: "p1", name: "Rice", price_kobo: 150000 },
        { id: "p2", name: "Beans", price_kobo: 90000 },
      ],
      stock: [{ product_id: "p2", stock: "4" }],
      productCalls,
    });
    const r = await getStorefront(client, "s1");
    expect(productCalls).toContainEqual(["eq", "vendor_id", "s1"]);
    expect(productCalls).toContainEqual(["eq", "active", true]);
    expect(r?.products).toEqual([
      { id: "p1", name: "Rice", price_kobo: 150000, stock: 0 },
      { id: "p2", name: "Beans", price_kobo: 90000, stock: 4 },
    ]);
    expect(client.rpc).toHaveBeenCalledWith("storefront_stock", { product_ids: ["p1", "p2"] });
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
