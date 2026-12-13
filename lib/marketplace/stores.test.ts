import { describe, expect, it } from "vitest";
import { fakeClient } from "@/test/fake-supabase";
import { getMyStore } from "./stores";

describe("getMyStore", () => {
  it("returns the owner's store, selecting only public columns", async () => {
    const store = { id: "s1", store_name: "Ada Snacks", whatsapp_number: null };
    const { client, calls } = fakeClient({ vendors: { data: store } });
    expect(await getMyStore(client, "u1")).toEqual(store);
    expect(calls.vendors).toContainEqual(["select", "id, store_name, whatsapp_number"]);
    expect(calls.vendors).toContainEqual(["eq", "owner_id", "u1"]);
  });

  it("returns null when the vendor has no store yet", async () => {
    expect(await getMyStore(fakeClient({ vendors: { data: null } }).client, "u1")).toBeNull();
  });

  it("throws a generic error on failure", async () => {
    await expect(getMyStore(fakeClient({ vendors: { error: { code: "x" } } }).client, "u1")).rejects.toThrow(
      "Could not load store",
    );
  });
});
