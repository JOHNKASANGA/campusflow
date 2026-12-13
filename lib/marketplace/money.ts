// Money is integer kobo everywhere. These two functions are the only place naira text
// is converted, and they use string/integer maths only (no floats), so no rounding errors.

const MAX_KOBO = 1_000_000_000; // ₦10,000,000 — well inside Postgres integer range

// "1500" → 150000, "1,500.5" → 150050, "₦2,000.75" → 200075. Returns null if invalid.
export function nairaToKobo(raw: string): number | null {
  const s = raw.replace(/[₦,\s]/g, "");
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const kobo = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return kobo <= MAX_KOBO ? kobo : null;
}

// 150050 → "₦1,500.50"; -2550 → "−₦25.50" (sign handled separately so negatives format correctly)
export function formatNaira(kobo: number): string {
  const sign = kobo < 0 ? "−" : "";
  const abs = Math.abs(kobo);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}₦${whole.toLocaleString("en-NG")}.${frac}`;
}

// 150050 → "1500.50" (for pre-filling edit forms)
export function koboToInput(kobo: number): string {
  return `${Math.floor(kobo / 100)}.${String(kobo % 100).padStart(2, "0")}`;
}
