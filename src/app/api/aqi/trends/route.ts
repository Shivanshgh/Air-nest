import { NextRequest, NextResponse } from "next/server";
import { getAirQualityTrends } from "@/lib/services/aq";

export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lon = Number(request.nextUrl.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: "Provide valid lat and lon coordinates." }, { status: 400 });
  }
  return NextResponse.json(await getAirQualityTrends(lat, lon), {
    headers: { "Cache-Control": "no-store" },
  });
}
