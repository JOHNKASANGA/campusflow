import { describe, expect, it } from "vitest";
import { checkDb, type HealthClient } from "./health";

function fakeClient(result: () => Promise<{ error: unknown }>): HealthClient {
  return { from: () => ({ select: () => ({ limit: () => result() }) }) };
}

describe("checkDb", () => {
  it("returns ok when the query succeeds", async () => {
    expect(await checkDb(fakeClient(async () => ({ error: null })))).toBe("ok");
  });

  it("returns down when Supabase returns an error", async () => {
    expect(await checkDb(fakeClient(async () => ({ error: { message: "relation missing" } })))).toBe("down");
  });

  it("returns down and does not leak when the client throws", async () => {
    const result = await checkDb(
      fakeClient(async () => {
        throw new Error("secret internal detail");
      }),
    );
    expect(result).toBe("down");
  });
});
