import { NextResponse } from "next/server";

const TEST_LAT = "28.41";
const TEST_LON = "77.31";
const USER_AGENT = "AirNest/1.0 (health-check; +https://airnest.app)";

export async function GET() {
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: TEST_LAT,
    longitude: TEST_LON,
    current: "us_aqi,pm2_5,pm10",
    timezone: "auto",
  }).toString();

  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    const elapsedMs = Date.now() - startedAt;

    if (!response.ok) {
      const snippet = (await response.text().catch(() => "")).slice(0, 300);
      console.error("[health/upstream] Open-Meteo non-OK", {
        url: url.toString(),
        status: response.status,
        elapsedMs,
        bodySnippet: snippet,
      });
      return NextResponse.json(
        {
          ok: false,
          status: response.status,
          elapsedMs,
          error: `Upstream HTTP ${response.status}${snippet ? `: ${snippet}` : ""}`,
          urlHost: url.host,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const payload = (await response.json().catch(() => null)) as {
      current?: { us_aqi?: unknown };
    } | null;
    const valid = Boolean(payload?.current && typeof payload.current.us_aqi === "number" && Number.isFinite(payload.current.us_aqi));

    if (!valid) {
      console.error("[health/upstream] Open-Meteo invalid JSON shape", {
        url: url.toString(),
        status: response.status,
        elapsedMs,
      });
    }

    return NextResponse.json(
      {
        ok: valid,
        status: response.status,
        elapsedMs,
        error: valid ? null : "Response JSON missing numeric current.us_aqi",
        urlHost: url.host,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const errObj = err instanceof Error ? err : new Error(String(err));
    console.error("[health/upstream] Open-Meteo fetch failed", {
      url: url.toString(),
      status: null,
      elapsedMs,
      errorName: errObj.name,
      errorMessage: errObj.message,
    });
    return NextResponse.json(
      {
        ok: false,
        status: null,
        elapsedMs,
        error: `${errObj.name}: ${errObj.message}`,
        urlHost: url.host,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    clearTimeout(timeout);
  }
}
