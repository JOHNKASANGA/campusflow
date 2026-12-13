import { describe, expect, it } from "vitest";
import { formatNaira, koboToInput, nairaToKobo } from "./money";

describe("nairaToKobo", () => {
  it("converts whole and decimal naira without float error", () => {
    expect(nairaToKobo("1500")).toBe(150000);
    expect(nairaToKobo("1,500.5")).toBe(150050);
    expect(nairaToKobo("₦ 2,000.75")).toBe(200075);
    expect(nairaToKobo("0.29")).toBe(29); // 0.29 * 100 is 28.999… in float maths
    expect(nairaToKobo("0")).toBe(0);
  });

  it("accepts the maximum and rejects above it", () => {
    expect(nairaToKobo("10000000")).toBe(1_000_000_000);
    expect(nairaToKobo("10000000.01")).toBeNull();
  });

  it("rejects negatives, 3+ decimals, text and empty", () => {
    expect(nairaToKobo("-5")).toBeNull();
    expect(nairaToKobo("1.005")).toBeNull();
    expect(nairaToKobo("abc")).toBeNull();
    expect(nairaToKobo("")).toBeNull();
  });
});

describe("formatNaira / koboToInput", () => {
  it("formats kobo for display and for edit forms", () => {
    expect(formatNaira(150050)).toBe("₦1,500.50");
    expect(formatNaira(5)).toBe("₦0.05");
    expect(koboToInput(150050)).toBe("1500.50");
  });
});
