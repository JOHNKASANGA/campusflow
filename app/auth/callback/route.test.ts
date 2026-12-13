import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const exchange = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: exchange } }),
}));

const { GET } = await import("./route");

const req = (qs: string) => new NextRequest(`http://localhost:3000/auth/callback${qs}`);

describe("GET /auth/callback", () => {
  beforeEach(() => {
    exchange.mockReset();
  });

  it("redirects to status=confirmed when the code exchange succeeds", async () => {
    exchange.mockResolvedValue({ error: null });
    const res = await GET(req("?code=good"));
    expect(exchange).toHaveBeenCalledWith("good");
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?status=confirmed");
  });

  it("redirects to status=failed with no code, without calling Supabase", async () => {
    const res = await GET(req(""));
    expect(exchange).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?status=failed");
  });

  it("redirects to status=failed when the exchange errors or throws", async () => {
    exchange.mockResolvedValueOnce({ error: { message: "bad" } });
    expect((await GET(req("?code=x"))).headers.get("location")).toContain("status=failed");
    exchange.mockImplementationOnce(async () => {
      throw new Error("network");
    });
    expect((await GET(req("?code=x"))).headers.get("location")).toContain("status=failed");
  });
});
