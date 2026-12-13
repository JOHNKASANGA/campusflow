export type StoreInput = { storeName: string; whatsappNumber: string | null };
type Result = { ok: true; data: StoreInput } | { ok: false; error: string };

// Nigerian mobile numbers: 0[7-9][0-1]XXXXXXXX locally, or 234... / +234... internationally.
const LOCAL_RE = /^0([789][01]\d{8})$/;
const INTL_RE = /^\+?234([789][01]\d{8})$/;

// Returns the number as 234XXXXXXXXXX (the form wa.me links need), or null if invalid.
export function normaliseNigerianMobile(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, "");
  const m = LOCAL_RE.exec(digits) ?? INTL_RE.exec(digits);
  return m ? `234${m[1]}` : null;
}

// WhatsApp number is optional; if given it must be a valid Nigerian mobile.
export function validateStore(raw: Record<string, unknown>): Result {
  const storeName = typeof raw.storeName === "string" ? raw.storeName.trim().replace(/\s+/g, " ") : "";
  const whatsappRaw = typeof raw.whatsappNumber === "string" ? raw.whatsappNumber.trim() : "";

  if (storeName.length < 2 || storeName.length > 60) {
    return { ok: false, error: "Store name must be 2–60 characters." };
  }
  if (!whatsappRaw) return { ok: true, data: { storeName, whatsappNumber: null } };

  const whatsappNumber = normaliseNigerianMobile(whatsappRaw);
  if (!whatsappNumber) return { ok: false, error: "Enter a valid Nigerian WhatsApp number, e.g. 08012345678." };
  return { ok: true, data: { storeName, whatsappNumber } };
}
