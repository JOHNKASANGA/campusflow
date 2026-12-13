import { normaliseNigerianMobile } from "./validate-store";

// Free WhatsApp click-to-chat links (wa.me). No API, no cost: they open WhatsApp with a pre-filled message.
// Numbers are stored as 234XXXXXXXXXX (see validate-store.ts), which is the format wa.me expects.

const WA_NUMBER_RE = /^234[789][01]\d{8}$/;

// Chat with a specific number. Returns null if the number is missing or not a valid stored number.
export function whatsappChatLink(number: string | null | undefined, text: string): string | null {
  if (!number || !WA_NUMBER_RE.test(number)) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// Profile phones are stored as typed at signup (080…, +234…, 234…); wa.me needs 234XXXXXXXXXX.
export function whatsappChatLinkAnyFormat(phone: string | null | undefined, text: string): string | null {
  return phone ? whatsappChatLink(normaliseNigerianMobile(phone), text) : null;
}

// Opens WhatsApp's "send to…" picker with the text ready (for sharing to status or groups).
export function whatsappShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// Absolute link to a store for use inside WhatsApp messages; null if NEXT_PUBLIC_SITE_URL is not set
// (a relative path is useless in a chat, so callers leave the link out instead).
export function storeUrl(storeId: string): string | null {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  return base ? `${base}/store/${storeId}` : null;
}
