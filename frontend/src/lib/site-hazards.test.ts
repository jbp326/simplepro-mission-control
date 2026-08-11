import { describe, expect, it } from "vitest";

import {
  censusGeocodeUrl,
  parseCensusGeocode,
  parseUsgsSeismic,
  SiteHazardError,
  usgsSeismicUrl,
} from "./site-hazards";

describe("parseCensusGeocode", () => {
  it("extracts coordinates from a match", () => {
    const result = parseCensusGeocode({
      result: {
        addressMatches: [
          {
            matchedAddress: "4637 CHABOT DR, PLEASANTON, CA, 94588",
            coordinates: { x: -121.8747, y: 37.6604 },
          },
        ],
      },
    });
    expect(result.latitude).toBeCloseTo(37.6604);
    expect(result.longitude).toBeCloseTo(-121.8747);
    expect(result.matchedAddress).toContain("PLEASANTON");
  });

  it("throws a geocode-stage error when there is no match", () => {
    expect(() =>
      parseCensusGeocode({ result: { addressMatches: [] } }),
    ).toThrowError(SiteHazardError);
    try {
      parseCensusGeocode({});
    } catch (error) {
      expect((error as SiteHazardError).stage).toBe("geocode");
    }
  });
});

describe("parseUsgsSeismic", () => {
  it("extracts design values (Chabot-like site)", () => {
    const values = parseUsgsSeismic({
      response: {
        data: { ss: 2.01, s1: 0.83, sds: 1.44, sd1: 1.14, sdc: "E" },
      },
    });
    expect(values.sds).toBeCloseTo(1.44);
    expect(values.sdc).toBe("E");
  });

  it("throws a seismic-stage error when SDS is missing", () => {
    expect(() =>
      parseUsgsSeismic({ response: { data: { ss: null } } }),
    ).toThrowError(SiteHazardError);
  });
});

describe("request URLs", () => {
  it("pins ASCE 7-22, Risk Category II, Default site class", () => {
    const url = usgsSeismicUrl(37.66, -121.87);
    expect(url).toContain("asce7-22");
    expect(url).toContain("riskCategory=II");
    expect(url).toContain("siteClass=Default");
  });

  it("geocodes against the current public benchmark", () => {
    const url = censusGeocodeUrl("920 Larkin St, Salinas, CA");
    expect(url).toContain("benchmark=Public_AR_Current");
    expect(url).toContain("Salinas");
  });
});
