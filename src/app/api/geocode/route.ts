import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim();
  if (!name || name.length > 100) return NextResponse.json({ error: "Provide a city name up to 100 characters." }, { status: 400 });
  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.search = new URLSearchParams({ name, count: "1", language: "en", format: "json" }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(7000), next: { revalidate: 86400 } });
    if (!response.ok) return NextResponse.json({ error: "Location lookup is unavailable." }, { status: 502 });
    const payload = await response.json() as { results?: { name?: string; country?: string; latitude?: number; longitude?: number }[] };
    const match = payload.results?.[0];
    if (!match || !Number.isFinite(match.latitude) || !Number.isFinite(match.longitude)) return NextResponse.json({ error: "No matching location was found." }, { status: 404 });
    return NextResponse.json({ name: match.name, country: match.country, latitude: match.latitude, longitude: match.longitude }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch {
    return NextResponse.json({ error: "Location lookup is unavailable." }, { status: 502 });
  }
}
