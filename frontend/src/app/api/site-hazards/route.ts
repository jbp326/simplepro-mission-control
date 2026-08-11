import { NextResponse } from "next/server";

import { lookupSiteHazards, SiteHazardError } from "@/lib/site-hazards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const address = new URL(request.url).searchParams.get("address")?.trim();
  if (!address) {
    return NextResponse.json(
      { error: "Provide an address, e.g. ?address=4637 Chabot Dr, Pleasanton, CA" },
      { status: 400 },
    );
  }

  try {
    const hazards = await lookupSiteHazards(address);
    return NextResponse.json(hazards);
  } catch (error) {
    if (error instanceof SiteHazardError) {
      return NextResponse.json(
        { error: error.message, stage: error.stage },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: "Hazard lookup failed. Check network access and try again." },
      { status: 502 },
    );
  }
}
