import { describe, expect, it, vi } from "vitest";
import { storeUrl, whatsappChatLink, whatsappChatLinkAnyFormat, whatsappShareLink } from "./whatsapp";

describe("whatsappChatLink", () => {
  it("builds a wa.me link with the message URL-encoded", () => {
    expect(whatsappChatLink("2348012345678", "Hi Ada's Snacks & co? 100%")).toBe(
      "https://wa.me/2348012345678?text=Hi%20Ada's%20Snacks%20%26%20co%3F%20100%25",
    );
  });

  it("returns null for a missing or malformed number (no link rendered)", () => {
    expect(whatsappChatLink(null, "hi")).toBeNull();
    expect(whatsappChatLink("", "hi")).toBeNull();
    expect(whatsappChatLink("08012345678", "hi")).toBeNull();
    expect(whatsappChatLink("2348012345678/evil", "hi")).toBeNull();
  });
});

describe("whatsappShareLink", () => {
  it("opens the share picker with the text", () => {
    expect(whatsappShareLink("Shop: https://x.test/store/1")).toBe(
      "https://wa.me/?text=Shop%3A%20https%3A%2F%2Fx.test%2Fstore%2F1",
    );
  });
});

describe("storeUrl", () => {
  it("builds an absolute store link, stripping a trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://campusflow.test/");
    expect(storeUrl("abc")).toBe("https://campusflow.test/store/abc");
  });

  it("returns null when the site URL is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(storeUrl("abc")).toBeNull();
  });
});

describe("whatsappChatLink number boundaries", () => {
  it("accepts 2347/2348/2349 mobiles and rejects wrong length or a plus sign", () => {
    expect(whatsappChatLink("2347012345678", "x")).not.toBeNull();
    expect(whatsappChatLink("2349112345678", "x")).not.toBeNull();
    expect(whatsappChatLink("234801234567", "x")).toBeNull();
    expect(whatsappChatLink("23480123456789", "x")).toBeNull();
    expect(whatsappChatLink("+2348012345678", "x")).toBeNull();
    expect(whatsappChatLink("2346012345678", "x")).toBeNull();
  });
});

describe("whatsappChatLinkAnyFormat", () => {
  it("normalises 080…, +234… and 234… profile phones to wa.me's 234 format", () => {
    for (const p of ["08031234567", "+2348031234567", "2348031234567", "0803 123 4567"]) {
      expect(whatsappChatLinkAnyFormat(p, "hi")).toBe("https://wa.me/2348031234567?text=hi");
    }
  });

  it("returns null for a missing or non-Nigerian-mobile phone", () => {
    expect(whatsappChatLinkAnyFormat(null, "hi")).toBeNull();
    expect(whatsappChatLinkAnyFormat("+14155550100", "hi")).toBeNull();
  });
});
