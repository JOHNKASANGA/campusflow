import { describe, expect, it } from "vitest";
import { validateLogin, validateSignup } from "./validate";

const good = {
  email: "  Ada@Unilag.edu.ng ",
  password: "password123",
  fullName: " Ada Obi ",
  phone: "0801 234-5678",
  role: "vendor",
};

describe("validateSignup", () => {
  it("accepts valid input and normalises it", () => {
    const r = validateSignup(good);
    expect(r).toEqual({
      ok: true,
      data: { email: "ada@unilag.edu.ng", password: "password123", fullName: "Ada Obi", phone: "08012345678", role: "vendor" },
    });
  });

  it("rejects role=admin", () => {
    expect(validateSignup({ ...good, role: "admin" })).toEqual({ ok: false, error: "Choose vendor or customer." });
  });

  it("rejects a short password", () => {
    expect(validateSignup({ ...good, password: "short" }).ok).toBe(false);
  });

  it("rejects a bad email and a bad phone", () => {
    expect(validateSignup({ ...good, email: "not-an-email" }).ok).toBe(false);
    expect(validateSignup({ ...good, phone: "12ab" }).ok).toBe(false);
  });

  it("rejects missing fields and non-string values", () => {
    expect(validateSignup({}).ok).toBe(false);
    expect(validateSignup({ ...good, password: 12345678 }).ok).toBe(false);
  });
});

describe("validateLogin", () => {
  it("accepts and lowercases email", () => {
    expect(validateLogin({ email: "A@B.CO", password: "x" })).toEqual({ ok: true, data: { email: "a@b.co", password: "x" } });
  });

  it("rejects empty password with a generic message", () => {
    expect(validateLogin({ email: "a@b.co", password: "" })).toEqual({ ok: false, error: "Invalid email or password." });
  });
});
