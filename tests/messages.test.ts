import { describe, it, expect } from "vitest";
import { pickBody, localizedBodiesForWallet } from "../src/lib/messages";

describe("message localization", () => {
  const bodies = { es: "Hola" };
  it("uses the customer's language", () => {
    expect(pickBody(bodies, "es", "es")).toEqual({ locale: "es", body: "Hola" });
  });
  it("falls back to the business default", () => {
    expect(pickBody({ es: "Hola" }, "es", "es")).toEqual({ locale: "es", body: "Hola" });
  });
  it("never returns an empty body", () => {
    expect(pickBody({}, "es", "es")).toBeNull();
    expect(pickBody({ es: "   " }, "es", "es")).toBeNull();
  });
  it("builds one wallet string per locale", () => {
    const out = localizedBodiesForWallet(bodies, "es");
    expect(Object.keys(out)).toEqual(["es"]);
    expect(out.es.body).toBe("Hola");
  });
});
