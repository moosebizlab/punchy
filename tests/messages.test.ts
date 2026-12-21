import { describe, it, expect } from "vitest";
import { pickBody, localizedBodiesForWallet } from "../src/lib/messages";

describe("message localization", () => {
  const bodies = { en: "Hello", fr: "Bonjour", es: "Hola" };
  it("uses the customer's language", () => {
    expect(pickBody(bodies, "fr", "en")).toEqual({ locale: "fr", body: "Bonjour" });
    expect(pickBody(bodies, "es", "en")).toEqual({ locale: "es", body: "Hola" });
  });
  it("falls back to business default then English", () => {
    expect(pickBody({ en: "Hello" }, "fr", "en")).toEqual({ locale: "en", body: "Hello" });
    expect(pickBody({ fr: "Bonjour" }, "es", "fr")).toEqual({ locale: "fr", body: "Bonjour" });
  });
  it("never returns an empty body", () => {
    expect(pickBody({}, "en", "en")).toBeNull();
    expect(pickBody({ en: "   " }, "en", "en")).toBeNull();
  });
  it("builds one wallet string per locale", () => {
    const out = localizedBodiesForWallet(bodies, "en");
    expect(Object.keys(out)).toEqual(["en", "fr", "es"]);
    expect(out.fr.body).toBe("Bonjour");
  });
});
