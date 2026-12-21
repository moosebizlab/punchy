import { describe, it, expect } from "vitest";
import { normalizeScannedCode } from "../src/lib/scan-code";

describe("scanned code normalization", () => {
  it("passes a plain serial through", () => {
    expect(normalizeScannedCode("PNC-ABC123")).toBe("PNC-ABC123");
    expect(normalizeScannedCode("  PNC-ABC123  ")).toBe("PNC-ABC123");
  });
  it("extracts the serial from a web-card URL or join link", () => {
    expect(normalizeScannedCode("https://punchy.chicle.ca/card/PNC-ABC123?k=abc")).toBe("PNC-ABC123");
    expect(normalizeScannedCode("https://punchy.chicle.ca/fr/card/PNC-XYZ")).toBe("PNC-XYZ");
    expect(normalizeScannedCode("https://punchy.chicle.ca/api/wallet/google/preview?serial=PNC-Q")).toBe("PNC-Q");
  });
  it("returns empty for empty input", () => {
    expect(normalizeScannedCode("")).toBe("");
  });
});
