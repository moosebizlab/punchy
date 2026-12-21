import { describe, it, expect } from "vitest";
import { distanceMeters, locationsContaining } from "../src/lib/geo";

describe("geofence", () => {
  it("computes a known distance", () => {
    // 1 degree of latitude at the equator ~ 111.2 km
    const d = distanceMeters(0, 0, 1, 0);
    expect(d).toBeGreaterThan(110_000); expect(d).toBeLessThan(112_000);
  });
  it("selects only locations whose radius contains the point, nearest first", () => {
    const locs = [
      { id: "near", latitude: 45.5017, longitude: -73.5673, geofenceRadiusM: 200 },
      { id: "far", latitude: 45.6, longitude: -73.6, geofenceRadiusM: 200 },
      { id: "no-coords", latitude: null, longitude: null, geofenceRadiusM: 5000 },
      { id: "override", latitude: 45.5019, longitude: -73.5673, radiusM: 100000 },
    ];
    const hit = locationsContaining(locs, 45.5017, -73.5673);
    expect(hit.map((l) => l.id)).toEqual(["near", "override"]);
    expect(hit[0].distanceM).toBe(0);
  });
});
