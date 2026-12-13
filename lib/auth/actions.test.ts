import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const auth = { signUp: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn() };
let profileRole: string | null = null;
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth,
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: profileRole ? { role: profileRole } : null }) }) }),
    }),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));

const { signUp, signIn, signOut } = await import("./actions");

function form(fields: Record<string, string>) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
  return fd;
}

const signupFields = {
  email: "ada@unilag.edu.ng",
  password: "password123",
  fullName: "Ada Obi",
  phone: "08012345678",
  role: "vendor",
};

beforeEach(() => {
  Object.values(auth).forEach((f) => f.mockReset());
  profileRole = null;
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://campusflow.test/");
});

describe("signUp", () => {
  it("does not call Supabase when input is invalid", async () => {
    const r = await signUp({}, form({ ...signupFields, role: "admin" }));
    expect(r.error).toBe("Choose vendor or customer.");
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("sends role/name/phone as metadata and the callback URL", async () => {
    auth.signUp.mockResolvedValue({ error: null });
    const r = await signUp({}, form(signupFields));
    expect(r.message).toMatch(/Check your email/);
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ada@unilag.edu.ng",
      password: "password123",
      options: {
        data: { role: "vendor", full_name: "Ada Obi", phone: "08012345678" },
        emailRedirectTo: "https://campusflow.test/auth/callback",
      },
    });
  });

  it("returns a generic error without leaking the Supabase message", async () => {
    auth.signUp.mockResolvedValue({ error: { message: "duplicate key internal" } });
    const r = await signUp({}, form(signupFields));
    expect(r.error).toBe("Could not create the account. Try again later.");
  });
});

describe("signIn", () => {
  const creds = { email: "ada@unilag.edu.ng", password: "password123" };

  it("redirects a vendor to /vendor", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    profileRole = "vendor";
    await expect(signIn({}, form(creds))).rejects.toMatchObject({ to: "/vendor" });
  });

  it("redirects a customer to /", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: { id: "u2" } }, error: null });
    profileRole = "customer";
    await expect(signIn({}, form(creds))).rejects.toMatchObject({ to: "/" });
  });

  it("returns the generic message on bad credentials", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: "Invalid login" } });
    const r = await signIn({}, form(creds));
    expect(r.error).toBe("Invalid email or password, or email not yet confirmed.");
  });
});

describe("signOut", () => {
  it("signs out and redirects to /login even if Supabase throws", async () => {
    auth.signOut.mockImplementation(async () => {
      throw new Error("network");
    });
    await expect(signOut()).rejects.toMatchObject({ to: "/login" });
    expect(auth.signOut).toHaveBeenCalled();
  });
});
