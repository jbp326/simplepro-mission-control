/**
 * Site hazard lookup: address → seismic design values, matching how Ben uses
 * ascehazardtool.org (ASCE 7-22, Risk Category II, Site Class "Default").
 *
 * Data sources:
 * - Geocoding: US Census Bureau geocoder (free, no key, US addresses).
 * - Seismic: USGS Seismic Design Web Services (the same authoritative dataset
 *   the ASCE Hazard Tool presents), endpoint asce7-22.
 * - Wind: no official public API exists for ASCE 7 wind speeds — the value
 *   stays manual entry; the UI notes typical CA ranges and county overrides.
 */

export type GeocodeResult = {
  matchedAddress: string;
  latitude: number;
  longitude: number;
};

export type SeismicDesignValues = {
  ss: number | null;
  s1: number | null;
  sds: number | null;
  sd1: number | null;
  sdc: string | null;
};

export type SiteHazards = {
  query: string;
  matchedAddress: string;
  latitude: number;
  longitude: number;
  standard: "ASCE 7-22";
  riskCategory: "II";
  siteClass: "Default";
  seismic: SeismicDesignValues;
};

export class SiteHazardError extends Error {
  constructor(
    message: string,
    public readonly stage: "geocode" | "seismic",
  ) {
    super(message);
    this.name = "SiteHazardError";
  }
}

type CensusGeocodeResponse = {
  result?: {
    addressMatches?: Array<{
      matchedAddress?: string;
      coordinates?: { x?: number; y?: number };
    }>;
  };
};

export function parseCensusGeocode(payload: unknown): GeocodeResult {
  const match = (payload as CensusGeocodeResponse)?.result
    ?.addressMatches?.[0];
  const longitude = match?.coordinates?.x;
  const latitude = match?.coordinates?.y;
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude)
  ) {
    throw new SiteHazardError(
      "Address not found. Try a fuller street address (street, city, state).",
      "geocode",
    );
  }
  return {
    matchedAddress: match?.matchedAddress ?? "",
    latitude,
    longitude,
  };
}

type UsgsDesignResponse = {
  response?: {
    data?: Record<string, unknown>;
  };
};

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseUsgsSeismic(payload: unknown): SeismicDesignValues {
  const data = (payload as UsgsDesignResponse)?.response?.data;
  if (!data || typeof data !== "object") {
    throw new SiteHazardError(
      "USGS seismic service returned an unexpected response for this location.",
      "seismic",
    );
  }
  const values: SeismicDesignValues = {
    ss: numberOrNull(data.ss),
    s1: numberOrNull(data.s1),
    sds: numberOrNull(data.sds),
    sd1: numberOrNull(data.sd1),
    sdc: typeof data.sdc === "string" ? data.sdc : null,
  };
  if (values.sds === null) {
    throw new SiteHazardError(
      "USGS did not return an SDS value for this location (it may be outside coverage, or the service flagged the site for a site-specific study).",
      "seismic",
    );
  }
  return values;
}

export function censusGeocodeUrl(address: string): string {
  const url = new URL(
    "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress",
  );
  url.searchParams.set("address", address);
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("format", "json");
  return url.toString();
}

export function usgsSeismicUrl(latitude: number, longitude: number): string {
  const url = new URL("https://earthquake.usgs.gov/ws/designmaps/asce7-22.json");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("riskCategory", "II");
  url.searchParams.set("siteClass", "Default");
  url.searchParams.set("title", "simplepro-mission-control");
  return url.toString();
}

export async function lookupSiteHazards(
  address: string,
  fetcher: typeof fetch = fetch,
): Promise<SiteHazards> {
  const geocodeResponse = await fetcher(censusGeocodeUrl(address), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!geocodeResponse.ok) {
    throw new SiteHazardError(
      `Census geocoder responded ${geocodeResponse.status}.`,
      "geocode",
    );
  }
  const geocode = parseCensusGeocode(await geocodeResponse.json());

  const seismicResponse = await fetcher(
    usgsSeismicUrl(geocode.latitude, geocode.longitude),
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!seismicResponse.ok) {
    throw new SiteHazardError(
      `USGS seismic service responded ${seismicResponse.status}.`,
      "seismic",
    );
  }
  const seismic = parseUsgsSeismic(await seismicResponse.json());

  return {
    query: address,
    matchedAddress: geocode.matchedAddress,
    latitude: geocode.latitude,
    longitude: geocode.longitude,
    standard: "ASCE 7-22",
    riskCategory: "II",
    siteClass: "Default",
    seismic,
  };
}
