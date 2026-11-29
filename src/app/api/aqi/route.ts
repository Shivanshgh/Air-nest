import { NextRequest, NextResponse } from "next/server";
import { getAirQuality, isValidCoordinates } from "@/lib/services/aq";

function parseCoordinate(raw: string | null): number {
  if (raw === null || raw.trim() === "") return Number.NaN;
  return Number(raw);
}

export async function GET(request: NextRequest) {
  const lat = parseCoordinate(request.nextUrl.searchParams.get("lat"));
  const lon = parseCoordinate(request.nextUrl.searchParams.get("lon"));

  if (!isValidCoordinates(lat, lon)) {
    return NextResponse.json(
      {
        error: "Provide valid lat (-90 to 90) and lon (-180 to 180) coordinates.",
        reason: "invalid_coordinates",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const data = await getAirQuality(lat, lon);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const errObj = err instanceof Error ? err : new Error(String(err));
    console.error("[/api/aqi] Unhandled error", {
      lat,
      lon,
      errorName: errObj.name,
      errorMessage: errObj.message,
    });
    return NextResponse.json(
      {
        aqi: null,
        category: "Unavailable",
        pm2_5: null,
        pm10: null,
        temperatureC: null,
        humidityPercent: null,
        windSpeedKmh: null,
        sourceStatus: "unavailable",
        reason: "network",
        observedAt: null,
        forecast: { points: [] },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
