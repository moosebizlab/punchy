import { describe, it, expect } from "vitest";
import { createPassAuthToken, passTokenHash, verifyPassAuthToken, signSession, verifySession } from "../src/lib/auth";
import { webCardKey, verifyWebCardKey } from "../src/lib/web-card-key";

describe("signed pass auth tokens", () => {
  it("is deterministic so an updated Apple pass keeps its authenticationToken", () => {
    expect(createPassAuthToken("PNC-ABC")).toBe(createPassAuthToken("PNC-ABC"));
    expect(createPassAuthToken("PNC-ABC")).not.toBe(createPassAuthToken("PNC-XYZ"));
  });
  it("verifies against the stored hash only for the right serial", () => {
    const serial = "PNC-ABC";
    const token = createPassAuthToken(serial);
    expect(verifyPassAuthToken(serial, token, passTokenHash(token))).toBe(true);
    expect(verifyPassAuthToken("PNC-OTHER", token, passTokenHash(token))).toBe(false);
    expect(verifyPassAuthToken(serial, "forged", passTokenHash(token))).toBe(false);
    expect(verifyPassAuthToken(serial, token, passTokenHash("forged"))).toBe(false);
  });
});

describe("web fallback card key", () => {
  it("is signed and bound to the serial", () => {
    const k = webCardKey("PNC-ABC");
    expect(verifyWebCardKey("PNC-ABC", k)).toBe(true);
    expect(verifyWebCardKey("PNC-XYZ", k)).toBe(false);
    expect(verifyWebCardKey("PNC-ABC", null)).toBe(false);
  });
});

describe("owner/staff sessions", () => {
  it("round-trips a signed, scoped session and rejects tampering", async () => {
    const token = await signSession({ sub: "u1", businessId: "b1", kind: "owner", locale: "fr" });
    const payload = await verifySession(token);
    expect(payload).toMatchObject({ sub: "u1", businessId: "b1", kind: "owner", locale: "fr" });
    expect(await verifySession(token.slice(0, -2) + "xx")).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });
});
