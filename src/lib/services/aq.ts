import type { AirQualityData, ForecastPoint } from "@/lib/types";

const CACHE_MS = 15 * 60 * 1000;
type CacheEntry = { at: number; value: AirQualityData };
const cache = new Map<string, CacheEntry>();

export function aqiCategory(value: number | null): string {
  if (value === null) return "Unavailable";
  if (value <= 50) return "Good";
  if (value <= 100) return "Moderate";
  if (value <= 150) return "Unhealthy for sensitive groups";
  if (value <= 200) return "Unhealthy";
  if (value <= 300) return "Very unhealthy";
  return "Hazardous";
}

function unavailable(): AirQualityData {
  return { aqi: null, category: "Unavailable", pm2_5: null, pm10: null, sourceStatus: "unavailable", observedAt: null, forecast: { points: [] } };
}

export async function getAirQuality(latitude: number, longitude: number): Promise<AirQualityData> {
  const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return { ...cached.value, sourceStatus: "cached" };
  try {
    const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
    url.search = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), current: "us_aqi,pm2_5,pm10", hourly: "pm2_5,us_aqi", forecast_hours: "24", timezone: "auto" }).toString();
    const response = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
    const raw = await response.json() as {
      current?: { time?: string; us_aqi?: number; pm2_5?: number; pm10?: number };
      hourly?: { time?: string[]; pm2_5?: (number | null)[] };
    };
    const current = raw.current;
    if (!current || !Number.isFinite(current.us_aqi)) throw new Error("AQI missing from response");
    const points: ForecastPoint[] = (raw.hourly?.time ?? []).slice(0, 24).map((time, index) => ({ time, pm2_5: finiteOrNull(raw.hourly?.pm2_5?.[index]) }));
    const value: AirQualityData = {
      aqi: finiteOrNull(current.us_aqi), category: aqiCategory(finiteOrNull(current.us_aqi)),
      pm2_5: finiteOrNull(current.pm2_5), pm10: finiteOrNull(current.pm10), sourceStatus: "live",
      observedAt: current.time ?? null, forecast: { points },
    };
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    if (cached) return { ...cached.value, sourceStatus: "cached" };
    return unavailable();
  }
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
