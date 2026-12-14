import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const PID = "00000000-0000-4000-8000-0000000000c1";
const insert = vi.fn(); // inventory_movements
const update = vi.fn(); // products update
const productInsert = vi.fn();
const costInsert = vi.fn();
const costUpsert = vi.fn();
const getMyProduct = vi.fn();
const getMyStore = vi.fn();
const requireVendor = vi.fn();

vi.mock("@/lib/auth/session", () => ({ requireVendor: () => requireVendor() }));
vi.mock("./stores", () => ({ getMyStore: (...a: unknown[]) => getMyStore(...a) }));
vi.mock("./products", () => ({ getMyProduct: (...a: unknown[]) => getMyProduct(...a) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { createProduct, restock, adjustStock, updateProduct } = await import("./product-actions");

function form(fields: Record<string, string>) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
  return fd;
}

beforeEach(() => {
  [insert, update, productInsert, costInsert, costUpsert, getMyProduct, getMyStore, requireVendor].forEach((f) =>
    f.mockReset(),
  );
  const chain = { eq: () => chain, then: (r: (v: unknown) => unknown) => r({ error: null }) };
  update.mockReturnValue(chain);
  insert.mockResolvedValue({ error: null });
  productInsert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: PID }, error: null }) }) });
  costInsert.mockResolvedValue({ error: null });
  costUpsert.mockResolvedValue({ error: null });
  const tables: Record<string, unknown> = {
    products: { insert: productInsert, update },
    product_costs: { insert: costInsert, upsert: costUpsert },
    inventory_movements: { insert },
  };
  requireVendor.mockResolvedValue({ supabase: { from: (t: string) => tables[t] }, user: { id: "u1" } });
  getMyStore.mockResolvedValue({ id: "store-1" });
});

describe("createProduct", () => {
  it("inserts with the session's store id, ignoring a vendor_id form field", async () => {
    await expect(
      createProduct({}, form({ name: "Rice", price: "1500", costPrice: "1000", vendor_id: "other-store" })),
    ).rejects.toMatchObject({ to: "/vendor/products" });
    expect(productInsert).toHaveBeenCalledWith({
      vendor_id: "store-1",
      name: "Rice",
      price_kobo: 150000,
      low_stock_threshold: 5,
      preorder: false,
      preorder_limit: null,
      ready_date: null,
    });
    expect(costInsert).toHaveBeenCalledWith({ product_id: PID, cost_price_kobo: 100000 });
  });

  it("never sends cost to the public products table", async () => {
    await expect(createProduct({}, form({ name: "Rice", price: "1500", costPrice: "1000" }))).rejects.toBeDefined();
    expect(productInsert.mock.calls[0][0]).not.toHaveProperty("cost_price_kobo");
  });

  it("reports when the cost price could not be saved", async () => {
    costInsert.mockResolvedValue({ error: { message: "rls" } });
    const r = await createProduct({}, form({ name: "Rice", price: "1500", costPrice: "1000" }));
    expect(r.error).toMatch(/cost price was not saved/);
  });

  it("sends a vendor without a store to /vendor", async () => {
    getMyStore.mockResolvedValue(null);
    await expect(createProduct({}, form({ name: "Rice", price: "1" }))).rejects.toMatchObject({ to: "/vendor" });
    expect(productInsert).not.toHaveBeenCalled();
  });
});

describe("updateProduct", () => {
  it("updates public fields and upserts cost separately", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 0 });
    await expect(
      updateProduct({}, form({ id: PID, name: "Rice", price: "2000", costPrice: "1200" })),
    ).rejects.toMatchObject({ to: `/vendor/products/${PID}` });
    expect(update).toHaveBeenCalledWith({
      name: "Rice",
      price_kobo: 200000,
      low_stock_threshold: 5,
      preorder: false,
      preorder_limit: null,
      ready_date: null,
    });
    expect(costUpsert).toHaveBeenCalledWith({ product_id: PID, cost_price_kobo: 120000 }, { onConflict: "product_id" });
  });

  it("refuses a product that is not in the vendor's store", async () => {
    getMyProduct.mockResolvedValue(null);
    const r = await updateProduct({}, form({ id: PID, name: "Rice", price: "1" }));
    expect(r.error).toBe("Product not found.");
    expect(getMyProduct).toHaveBeenCalledWith(expect.anything(), "store-1", PID);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("restock", () => {
  it("records a positive restock movement for the vendor's product", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 0 });
    await expect(restock({}, form({ id: PID, qty: "12" }))).rejects.toMatchObject({ to: "/vendor/products" });
    expect(insert).toHaveBeenCalledWith({ product_id: PID, qty_change: 12, reason: "restock" });
  });

  it("refuses another vendor's product and bad quantities", async () => {
    getMyProduct.mockResolvedValue(null);
    expect((await restock({}, form({ id: PID, qty: "5" }))).error).toBe("Product not found.");
    expect((await restock({}, form({ id: PID, qty: "-5" }))).error).toMatch(/quantity/);
    expect((await restock({}, form({ id: "not-a-uuid", qty: "5" }))).error).toBe("Product not found.");
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("adjustStock", () => {
  it("refuses an adjustment that would take stock below zero", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 3 });
    const r = await adjustStock({}, form({ id: PID, qty: "-4" }));
    expect(r.error).toMatch(/below zero/);
    expect(insert).not.toHaveBeenCalled();
  });

  it("records an allowed negative adjustment", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 3 });
    await expect(adjustStock({}, form({ id: PID, qty: "-3" }))).rejects.toMatchObject({ to: `/vendor/products/${PID}` });
    expect(insert).toHaveBeenCalledWith({ product_id: PID, qty_change: -3, reason: "adjustment" });
  });

  it("explains a database negative_stock refusal (stock changed after the check)", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 3 });
    insert.mockResolvedValueOnce({ error: { message: "negative_stock" } });
    const r = await adjustStock({}, form({ id: PID, qty: "-3" }));
    expect(r.error).toMatch(/Stock changed/);
  });
});

describe("setProductActive", () => {
  it("returns an error instead of redirecting when the database write fails", async () => {
    const failing = { eq: () => failing, then: (r: (v: unknown) => unknown) => r({ error: { message: "db down" } }) };
    update.mockReturnValue(failing);
    const { setProductActive } = await import("./product-actions");
    const r = await setProductActive({}, form({ id: PID, active: "false" }));
    expect(r.error).toBe("Could not save. Try again.");
  });

  it("hides the product and redirects on success", async () => {
    const { setProductActive } = await import("./product-actions");
    await expect(setProductActive({}, form({ id: PID, active: "false" }))).rejects.toMatchObject({ to: "/vendor/products" });
    expect(update).toHaveBeenCalledWith({ active: false });
  });
});

describe("product write failures", () => {
  it("createProduct returns a generic error and skips the cost insert when the product insert fails", async () => {
    productInsert.mockReturnValue({ select: () => ({ single: async () => ({ data: null, error: { message: "rls" } }) }) });
    const r = await createProduct({}, form({ name: "Rice", price: "1500", costPrice: "1000" }));
    expect(r.error).toBe("Could not save. Try again.");
    expect(costInsert).not.toHaveBeenCalled();
  });

  it("updateProduct returns a generic error (no redirect) when the cost upsert fails", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 0 });
    costUpsert.mockResolvedValue({ error: { message: "rls" } });
    const r = await updateProduct({}, form({ id: PID, name: "Rice", price: "2000", costPrice: "1200" }));
    expect(r.error).toBe("Could not save. Try again.");
  });
});

describe("pre-order fields", () => {
  it("createProduct saves pre-order settings from the form", async () => {
    await expect(
      createProduct({}, form({ name: "Cake", price: "5000", preorder: "on", preorderLimit: "12" })),
    ).rejects.toMatchObject({ to: "/vendor/products" });
    expect(productInsert.mock.calls[0][0]).toMatchObject({ preorder: true, preorder_limit: 12, ready_date: null });
  });

  it("updateProduct turning pre-orders off clears the limit and date", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 0 });
    await expect(
      updateProduct({}, form({ id: PID, name: "Cake", price: "5000", preorderLimit: "12", readyDate: "2099-01-01" })),
    ).rejects.toBeDefined();
    expect(update.mock.calls[0][0]).toMatchObject({ preorder: false, preorder_limit: null, ready_date: null });
  });
});

describe("pre-order edits and owed stock", () => {
  it("updateProduct saves pre-orders switched on with a limit and date", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: 0, ready_date: null });
    await expect(
      updateProduct({}, form({ id: PID, name: "Cake", price: "5000", preorder: "on", preorderLimit: "8", readyDate: "2099-01-01" })),
    ).resolves.toEqual({ error: "Ready date must be from today to a year ahead." });
    await expect(
      updateProduct({}, form({ id: PID, name: "Cake", price: "5000", preorder: "on", preorderLimit: "8" })),
    ).rejects.toBeDefined();
    expect(update.mock.calls[0][0]).toMatchObject({ preorder: true, preorder_limit: 8, ready_date: null });
  });

  it("adjustStock refuses to reduce stock while units are owed, without writing", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: -4 });
    const r = await adjustStock({}, form({ id: PID, qty: "-1" }));
    expect(r.error).toBe("4 units are owed. Restock instead of reducing stock.");
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("adjustStock increases while owed", () => {
  it("accepts a positive correction when stock is negative", async () => {
    getMyProduct.mockResolvedValue({ id: PID, stock: -3 });
    await expect(adjustStock({}, form({ id: PID, qty: "2" }))).rejects.toMatchObject({ to: `/vendor/products/${PID}` });
    expect(insert).toHaveBeenCalledWith({ product_id: PID, qty_change: 2, reason: "adjustment" });
  });
});
