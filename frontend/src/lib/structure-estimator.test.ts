import { describe, expect, it } from "vitest";

import {
  DEFAULT_INPUTS,
  evaluateStructure,
  type EstimatorInputs,
} from "./structure-estimator";

function inputs(overrides: Partial<EstimatorInputs>): EstimatorInputs {
  return { ...DEFAULT_INPUTS, ...overrides };
}

function selection(result: ReturnType<typeof evaluateStructure>, member: string) {
  const found = result.selections?.find((s) => s.member === member);
  if (!found) throw new Error(`missing selection for ${member}`);
  return found;
}

describe("evaluateStructure calibration points", () => {
  it("reproduces Salinas Bay (92 mph, SDS 1.12, 15' cols)", () => {
    const result = evaluateStructure(
      inputs({
        windSpeedMph: 92,
        sds: 1.12,
        columnHeightFt: 15,
        canopyWidthFt: 15,
        skinFrictionPsf: 250,
      }),
    );
    expect(result.tier).toBe("T1");
    expect(selection(result, "Columns").selection).toBe("W12x53");
    expect(selection(result, "Piers").selection).toBe('24"Ø × 12\'');
    expect(selection(result, "Purlins").selection).toContain("10CS");
  });

  it("reproduces Santa Luna low-seismic columns (SDS 0.76)", () => {
    const result = evaluateStructure(
      inputs({ sds: 0.76, columnHeightFt: 13, canopyWidthFt: 24 }),
    );
    expect(result.tier).toBe("T1");
    expect(selection(result, "Columns").selection).toBe("W14x43");
  });

  it("reproduces Waterstone as T2 with axial-governed piers", () => {
    const result = evaluateStructure(
      inputs({
        sds: 1.26,
        columnHeightFt: 18,
        tiltDeg: 10,
        canopyWidthFt: 41,
        skinFrictionPsf: 175,
      }),
    );
    expect(result.tier).toBe("T2");
    expect(result.poorSoils).toBe(true);
    expect(selection(result, "Columns").selection).toBe("W12x65");
    expect(selection(result, "Beams").selection).toBe("W14x53");
    expect(selection(result, "Piers").selection).toContain("21–22'");
    expect(result.flags.some((f) => f.id === "poor-soils")).toBe(true);
  });

  it("reproduces Chabot as T3 with HSS columns", () => {
    const result = evaluateStructure(
      inputs({
        windSpeedMph: 92,
        sds: 1.44,
        columnHeightFt: 17.5,
        canopyWidthFt: 42,
        groundSnowPsf: 6,
      }),
    );
    expect(result.tier).toBe("T3");
    expect(selection(result, "Columns").selection).toContain("HSS12x10x3/8");
    expect(selection(result, "Beams").selection).toBe("W14x48");
    expect(selection(result, "Piers").selection).toContain('30"Ø × 17–18\'');
    expect(selection(result, "Purlins").selection).toContain("12CS");
  });

  it("reproduces Arch Village wind-region behavior (130 mph special region)", () => {
    const result = evaluateStructure(
      inputs({
        windSpeedMph: 130,
        specialWindRegion: true,
        sds: 1.21,
        columnHeightFt: 16,
        canopyWidthFt: 35,
      }),
    );
    expect(result.tier).toBe("T2");
    expect(result.windRegion).toBe(true);
    expect(selection(result, "Purlins").selection).toContain("12CS4X071");
    expect(selection(result, "Beams").selection).toBe("W14x38");
    expect(result.flags.some((f) => f.id === "wind-region")).toBe(true);
  });
});

describe("evaluateStructure guardrails", () => {
  it("refuses to select members for snow country", () => {
    const result = evaluateStructure(inputs({ groundSnowPsf: 40 }));
    expect(result.selections).toBeNull();
    expect(
      result.flags.some(
        (f) => f.id === "snow-uncalibrated" && f.severity === "critical",
      ),
    ).toBe(true);
  });

  it("keeps trivial snow (Chabot's 6 psf) inside calibration", () => {
    const result = evaluateStructure(inputs({ groundSnowPsf: 6 }));
    expect(result.selections).not.toBeNull();
  });

  it("flags 45' bays as beyond the purlin catalog", () => {
    const result = evaluateStructure(inputs({ baySpacingFt: 45 }));
    expect(
      result.flags.some((f) => f.id === "bay-45" && f.severity === "critical"),
    ).toBe(true);
  });

  it("notes that tight bays buy little on the vertical system", () => {
    const result = evaluateStructure(inputs({ baySpacingFt: 27 }));
    expect(result.flags.some((f) => f.id === "bay-tight")).toBe(true);
  });

  it("warns on non-C exposure", () => {
    const result = evaluateStructure(inputs({ exposure: "B" }));
    expect(result.flags.some((f) => f.id === "exposure-uncalibrated")).toBe(
      true,
    );
  });

  it("treats plain 110+ mph sites as wind-region even without the flag", () => {
    const result = evaluateStructure(inputs({ windSpeedMph: 115 }));
    expect(result.windRegion).toBe(true);
  });
});
