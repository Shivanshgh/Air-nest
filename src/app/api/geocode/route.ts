import { NextRequest, NextResponse } from "next/server";
import type { GeoLocationResult } from "@/lib/types";

type OpenMeteoGeoResult = {
  name?: string;
  admin1?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
};

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim();
  if (!name || name.length > 100) {
    return NextResponse.json({ error: "Provide a city name up to 100 characters." }, { status: 400 });
  }
  const rawCount = Number(request.nextUrl.searchParams.get("count") || "1");
  const count = Number.isFinite(rawCount) ? Math.min(8, Math.max(1, Math.floor(rawCount))) : 1;

  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.search = new URLSearchParams({
      name,
      count: String(count),
      language: "en",
      format: "json",
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(7000), next: { revalidate: 86400 } });
    if (!response.ok) {
      return NextResponse.json({ error: "Location lookup is unavailable." }, { status: 502 });
    }
    const payload = (await response.json()) as { results?: OpenMeteoGeoResult[] };
    const results: GeoLocationResult[] = (payload.results ?? [])
      .filter(
        (item): item is OpenMeteoGeoResult & { name: string; latitude: number; longitude: number } =>
          typeof item.name === "string" && Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
      )
      .map((item) => ({
        name: item.name,
        ...(typeof item.admin1 === "string" && item.admin1 ? { admin1: item.admin1 } : {}),
        ...(typeof item.country === "string" && item.country ? { country: item.country } : {}),
        latitude: item.latitude,
        longitude: item.longitude,
      }));

    const match = results[0];
    if (!match) {
      return NextResponse.json({ error: "No matching location was found." }, { status: 404 });
    }

    return NextResponse.json(
      {
        name: match.name,
        ...(match.admin1 ? { admin1: match.admin1 } : {}),
        ...(match.country ? { country: match.country } : {}),
        latitude: match.latitude,
        longitude: match.longitude,
        ...(count > 1 ? { results } : {}),
      },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    );
  } catch {
    return NextResponse.json({ error: "Location lookup is unavailable." }, { status: 502 });
  }
}
