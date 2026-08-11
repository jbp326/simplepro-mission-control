/**
 * Structure estimating tiers calibrated against five TKJ Structural Engineering
 * calc packages (8 canopy designs): Salinas Bay, Santa Luna, Waterstone,
 * Arch Village, Chabot. See docs: Bay Spacing Calibration report (Aug 2026).
 *
 * ESTIMATING AID ONLY. Selections are calibrated expectations for pricing and
 * scoping — never a substitute for the engineer of record's project design.
 */

export type Exposure = "B" | "C" | "D";
export type BaySpacing = 18 | 27 | 36 | 45;

export type EstimatorInputs = {
  /** Basic wind speed V (mph), ASCE 7. */
  windSpeedMph: number;
  exposure: Exposure;
  /** County-mandated special wind region (e.g. Riverside County 130 mph). */
  specialWindRegion: boolean;
  /** Seismic SDS (g). */
  sds: number;
  columnHeightFt: number;
  tiltDeg: number;
  /** Ground snow load pg (psf). */
  groundSnowPsf: number;
  /** Allowable skin friction (psf); drives axial pier sizing. */
  skinFrictionPsf: number;
  canopyWidthFt: number;
  baySpacingFt: BaySpacing;
};

export const DEFAULT_INPUTS: EstimatorInputs = {
  windSpeedMph: 96,
  exposure: "C",
  specialWindRegion: false,
  sds: 1.0,
  columnHeightFt: 16,
  tiltDeg: 5,
  groundSnowPsf: 0,
  skinFrictionPsf: 250,
  canopyWidthFt: 35,
  baySpacingFt: 36,
};

export type TierId = "T1" | "T2" | "T3";

export type EstimatorFlag = {
  id: string;
  severity: "info" | "warning" | "critical";
  message: string;
};

export type MemberSelection = {
  member: "Purlins" | "Beams" | "Columns" | "Piers";
  selection: string;
  range: string;
  /** Calibration project(s) backing the pick. */
  basis: string;
  note?: string;
};

export type EstimatorResult = {
  tier: TierId;
  tierLabel: string;
  windRegion: boolean;
  poorSoils: boolean;
  flags: EstimatorFlag[];
  /** Null when the inputs fall outside the calibrated regimes. */
  selections: MemberSelection[] | null;
};

const TIER_LABELS: Record<TierId, string> = {
  T1: "T1 · Baseline (coastal/valley)",
  T2: "T2 · Elevated seismic or tall",
  T3: "T3 · Severe seismic (SDC E range)",
};

const SNOW_CALIBRATION_LIMIT_PSF = 15;
const POOR_SKIN_FRICTION_PSF = 200;
const WIDE_CANOPY_FT = 38;

export function evaluateStructure(inputs: EstimatorInputs): EstimatorResult {
  const flags: EstimatorFlag[] = [];
  const windRegion =
    inputs.specialWindRegion || inputs.windSpeedMph >= 110;
  const poorSoils = inputs.skinFrictionPsf < POOR_SKIN_FRICTION_PSF;
  const wide = inputs.canopyWidthFt >= WIDE_CANOPY_FT;

  const tier: TierId =
    inputs.sds > 1.35
      ? "T3"
      : inputs.sds > 1.15 ||
          inputs.columnHeightFt >= 17 ||
          inputs.tiltDeg >= 10
        ? "T2"
        : "T1";

  if (inputs.groundSnowPsf > SNOW_CALIBRATION_LIMIT_PSF) {
    flags.push({
      id: "snow-uncalibrated",
      severity: "critical",
      message: `Ground snow ${inputs.groundSnowPsf} psf is outside the calibration set (max 6 psf). Gravity will re-govern purlins and beams and the optimal bay likely tightens — get a project-specific design before pricing.`,
    });
    return {
      tier,
      tierLabel: TIER_LABELS[tier],
      windRegion,
      poorSoils,
      flags,
      selections: null,
    };
  }

  if (inputs.exposure !== "C") {
    flags.push({
      id: "exposure-uncalibrated",
      severity: "warning",
      message: `All calibration points are Exposure C. Exposure ${inputs.exposure} shifts wind pressures ${inputs.exposure === "B" ? "down (~25–35%)" : "up"} — treat selections as approximate.`,
    });
  }

  if (windRegion) {
    flags.push({
      id: "wind-region",
      severity: "warning",
      message:
        "Special wind region (~130 mph): calibrated sections run at 98%+ utilization (Arch Village). No headroom — carry contingency for a member step-up or tighter bay from the EOR.",
    });
  }

  if (poorSoils) {
    flags.push({
      id: "poor-soils",
      severity: "warning",
      message: `Skin friction ${inputs.skinFrictionPsf} psf < ${POOR_SKIN_FRICTION_PSF} psf: piers go axial-governed (Waterstone: 30"Ø × 21–22' vs ~9' lateral requirement). Pier cost ≈ 2.5× baseline.`,
    });
  }

  if (inputs.baySpacingFt === 45) {
    flags.push({
      id: "bay-45",
      severity: "critical",
      message:
        "45' bays exceed the calibrated 14-ga purlin catalog (~56% more purlin moment than 36'). Expect a heavier purlin family over the whole roof — usually a net cost loss. Priced here as extrapolation only.",
    });
  } else if (inputs.baySpacingFt < 36) {
    flags.push({
      id: "bay-tight",
      severity: "info",
      message: `${inputs.baySpacingFt}' bays: calibration shows little vertical-system savings (Santa Luna kept W14x43 columns and 24"Ø piers at 18–27' bays) while adding ${inputs.baySpacingFt === 27 ? "~33%" : "~100%"} more columns and piers vs 36'.`,
    });
  }

  const purlin12 =
    windRegion || inputs.sds > 1.35 || inputs.canopyWidthFt >= 40;
  const purlins: MemberSelection = {
    member: "Purlins",
    selection: purlin12 ? "12CS4X071 (14 ga)" : "10CS4X071 (14 ga)",
    range: purlin12
      ? "12CS4X071"
      : "10CS3.5X071 – 10CS4X071",
    basis: purlin12
      ? "Arch Village, Chabot"
      : "Salinas Bay, Santa Luna, Waterstone",
    note:
      inputs.baySpacingFt < 36
        ? "Tighter bays relax purlin demand (span²) — a profile step down may be available."
        : "Runs 83–100% utilized at 36' bays across the calibration set.",
  };

  let beams: MemberSelection;
  if (tier === "T3") {
    beams = {
      member: "Beams",
      selection: "W14x48",
      range: "W14x48",
      basis: "Chabot (42' wide, SDC E)",
    };
  } else if (tier === "T2") {
    beams = wide
      ? {
          member: "Beams",
          selection: "W14x53",
          range: "W14x48 – W14x53",
          basis: "Waterstone (41' wide)",
        }
      : {
          member: "Beams",
          selection: "W14x38",
          range: "W14x38 – W14x43",
          basis: "Arch Village 6x38 (35' wide)",
        };
  } else {
    beams = wide
      ? {
          member: "Beams",
          selection: "W14x43",
          range: "W14x43 – W14x48",
          basis: "Extrapolated (no wide T1 calibration point)",
          note: "Nearest points: Salinas W14x43 @ 53% (narrow), Santa Luna W14x34 @ 62% (27' bays).",
        }
      : {
          member: "Beams",
          selection: "W14x34",
          range: "W14x30 – W14x43",
          basis: "Santa Luna, Salinas Bay",
        };
  }
  if (windRegion) {
    beams = {
      ...beams,
      note: "Wind-region calibration shows beams at 98–99% utilization — expect no downsizing headroom.",
    };
  }

  const columns: MemberSelection =
    tier === "T3"
      ? {
          member: "Columns",
          selection: "HSS12x10x3/8 + base plate & (4) 1¾\" anchor rods",
          range: "HSS12x10x3/8",
          basis: "Chabot (SDS 1.44, SDC E)",
          note: "SDC E brings ductility detailing and added special inspection.",
        }
      : tier === "T2"
        ? {
            member: "Columns",
            selection: "W12x65",
            range: "W12x58 – W12x65",
            basis: "Waterstone, Arch Village",
            note: "Direct-embed 3–3.5' into pier; governed by 0.7·Ω·E seismic combos.",
          }
        : {
            member: "Columns",
            selection: inputs.sds > 0.9 ? "W12x53" : "W14x43",
            range: "W14x43 – W12x53",
            basis: "Santa Luna (SDS 0.76), Salinas Bay (SDS 1.12)",
            note: "Direct-embed; seismic-governed even at baseline SDS.",
          };

  let pier: MemberSelection;
  if (poorSoils) {
    pier = {
      member: "Piers",
      selection: '30"Ø × 21–22\'',
      range: '30"Ø × 21–22\'',
      basis: "Waterstone (skin friction 175 psf)",
      note: "Axial-governed: depth set by skin friction, not lateral. Confirm geotech before pricing.",
    };
  } else if (tier === "T3") {
    pier = {
      member: "Piers",
      selection: '30"Ø × 17–18\' · (12) #7 cage',
      range: '30"Ø × 17–18\'',
      basis: "Chabot",
    };
  } else if (tier === "T2") {
    pier = {
      member: "Piers",
      selection: '24–30"Ø × 14–16\'',
      range: '24"Ø × 14\' – 30"Ø × 16\'',
      basis: "Arch Village, Waterstone (lateral case)",
    };
  } else {
    pier = {
      member: "Piers",
      selection: '24"Ø × 12\'',
      range: '24"Ø × 11–14\'',
      basis: "Salinas Bay, Santa Luna",
    };
  }
  if (windRegion && !poorSoils && tier !== "T3") {
    pier = { ...pier, note: "Special wind region adds ~2–3' of pier depth (Arch Village)." };
  }

  return {
    tier,
    tierLabel: TIER_LABELS[tier],
    windRegion,
    poorSoils,
    flags,
    selections: [purlins, beams, columns, pier],
  };
}
