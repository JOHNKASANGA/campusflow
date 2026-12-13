export type Role = "vendor" | "customer";

export type SignupInput = {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: Role;
};
export type LoginInput = { email: string; password: string };

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{10,15}$/;

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

// Server-side checks for the signup form. Role is accepted only as vendor or customer,
// so nobody can sign up as admin by editing the form.
export function validateSignup(raw: Record<string, unknown>): Result<SignupInput> {
  const email = str(raw.email).toLowerCase();
  const password = typeof raw.password === "string" ? raw.password : "";
  const fullName = str(raw.fullName);
  const phone = str(raw.phone).replace(/[\s-]/g, "");
  const role = str(raw.role);

  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false, error: "Enter a valid email." };
  if (password.length < 8 || password.length > 72) return { ok: false, error: "Password must be 8–72 characters." };
  if (fullName.length < 2 || fullName.length > 80) return { ok: false, error: "Enter your full name." };
  if (!PHONE_RE.test(phone)) return { ok: false, error: "Enter a valid phone number." };
  if (role !== "vendor" && role !== "customer") return { ok: false, error: "Choose vendor or customer." };

  return { ok: true, data: { email, password, fullName, phone, role } };
}

export function validateLogin(raw: Record<string, unknown>): Result<LoginInput> {
  const email = str(raw.email).toLowerCase();
  const password = typeof raw.password === "string" ? raw.password : "";
  if (!EMAIL_RE.test(email) || !password) return { ok: false, error: "Invalid email or password." };
  return { ok: true, data: { email, password } };
}
