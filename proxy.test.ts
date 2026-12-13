import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUser = vi.fn();
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser } }) }));

const { proxy } = await import("./proxy");

const at = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`));
const isRedirectToLogin = (res: Response) =>
  res.status === 307 && res.headers.get("location") === "http://localhost:3000/login";

beforeEach(() => {
  getUser.mockReset();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
});

describe("proxy", () => {
  it("redirects logged-out visitors from /vendor and /vendor/*", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(isRedirectToLogin(await at("/vendor"))).toBe(true);
    expect(isRedirectToLogin(await at("/vendor/products"))).toBe(true);
  });

  it("lets logged-out visitors reach public pages, including /vendors-like paths", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(isRedirectToLogin(await at("/"))).toBe(false);
    expect(isRedirectToLogin(await at("/vendor-info"))).toBe(false);
  });

  it("lets a logged-in user into /vendor", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    expect(isRedirectToLogin(await at("/vendor"))).toBe(false);
  });

  it("fails closed when Supabase throws or env is missing", async () => {
    getUser.mockImplementation(async () => {
      throw new Error("network");
    });
    expect(isRedirectToLogin(await at("/vendor"))).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    expect(isRedirectToLogin(await at("/vendor"))).toBe(true);
  });
});
