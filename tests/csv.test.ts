import { describe, it, expect } from "vitest";
import { csvCell, toCsv } from "../src/lib/csv";

describe("CSV export", () => {
  it("escapes commas, quotes, newlines and nulls", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(42)).toBe("42");
  });
  it("serializes ISO dates and CRLF rows", () => {
    const d = new Date("2026-01-02T03:04:05.000Z");
    const out = toCsv(["name", "date"], [["Café, Inc", d], [null, null]]);
    expect(out).toContain('"Café, Inc",2026-01-02T03:04:05.000Z');
    expect(out.endsWith("\r\n")).toBe(true);
    expect(out.split("\r\n").length).toBe(4);
  });
});
