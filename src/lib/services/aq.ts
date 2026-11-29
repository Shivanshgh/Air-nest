import type { AirQualityData, AirTrendData, AirTrendPoint, ForecastPoint } from "@/lib/types";

const CACHE_MS = 15 * 60 * 1000;
type CacheEntry = { at: number; value: AirQualityData };
const cache = new Map<string, CacheEntry>();

type TrendCacheEntry = { at: number; value: AirTrendData };
const trendsCache = new Map<string, TrendCacheEntry>();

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
  return {
    aqi: null,
    category: "Unavailable",
    pm2_5: null,
    pm10: null,
    temperatureC: null,
    humidityPercent: null,
    windSpeedKmh: null,
    sourceStatus: "unavailable",
    observedAt: null,
    forecast: { points: [] },
  };
}

function unavailableTrends(): AirTrendData {
  return { sourceStatus: "unavailable", currentTime: null, points: [], past24h: [], next48h: [] };
}

async function fetchOpenMeteoWeather(
  latitude: number,
  longitude: number
): Promise<{ temperatureC: number | null; humidityPercent: number | null; windSpeedKmh: number | null }> {
  try {
    const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
    weatherUrl.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "temperature_2m,relative_humidity_2m,wind_speed_10m",
      timezone: "auto",
    }).toString();
    const res = await fetch(weatherUrl, { next: { revalidate: 900 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { temperatureC: null, humidityPercent: null, windSpeedKmh: null };
    const raw = (await res.json()) as {
      current?: { temperature_2m?: number; relative_humidity_2m?: number; wind_speed_10m?: number };
    };
    return {
      temperatureC: finiteOrNull(raw.current?.temperature_2m),
      humidityPercent: finiteOrNull(raw.current?.relative_humidity_2m),
      windSpeedKmh: finiteOrNull(raw.current?.wind_speed_10m),
    };
  } catch {
    return { temperatureC: null, humidityPercent: null, windSpeedKmh: null };
  }
}

export async function getAirQuality(latitude: number, longitude: number): Promise<AirQualityData> {
  const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return { ...cached.value, sourceStatus: "cached" };
  try {
    const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "us_aqi,pm2_5,pm10",
      hourly: "pm2_5,us_aqi",
      forecast_hours: "24",
      timezone: "auto",
    }).toString();
    const [response, weather] = await Promise.all([
      fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(8000) }),
      fetchOpenMeteoWeather(latitude, longitude),
    ]);
    if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
    const raw = (await response.json()) as {
      current?: { time?: string; us_aqi?: number; pm2_5?: number; pm10?: number };
      hourly?: { time?: string[]; pm2_5?: (number | null)[] };
    };
    const current = raw.current;
    if (!current || !Number.isFinite(current.us_aqi)) throw new Error("AQI missing from response");
    const points: ForecastPoint[] = (raw.hourly?.time ?? []).slice(0, 24).map((time, index) => ({
      time,
      pm2_5: finiteOrNull(raw.hourly?.pm2_5?.[index]),
    }));
    const value: AirQualityData = {
      aqi: finiteOrNull(current.us_aqi),
      category: aqiCategory(finiteOrNull(current.us_aqi)),
      pm2_5: finiteOrNull(current.pm2_5),
      pm10: finiteOrNull(current.pm10),
      temperatureC: weather.temperatureC,
      humidityPercent: weather.humidityPercent,
      windSpeedKmh: weather.windSpeedKmh,
      sourceStatus: "live",
      observedAt: current.time ?? null,
      forecast: { points },
    };
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    if (cached) return { ...cached.value, sourceStatus: "cached" };
    return unavailable();
  }
}

export async function getAirQualityTrends(latitude: number, longitude: number): Promise<AirTrendData> {
  const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = trendsCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return { ...cached.value, sourceStatus: "cached" };
  }
  try {
    const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "us_aqi,pm2_5",
      hourly: "pm2_5,us_aqi",
      past_hours: "24",
      forecast_hours: "48",
      timezone: "auto",
    }).toString();
    const response = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
    const raw = (await response.json()) as {
      current?: { time?: string };
      hourly?: { time?: string[]; pm2_5?: (number | null)[]; us_aqi?: (number | null)[] };
    };
    const times = raw.hourly?.time ?? [];
    if (times.length === 0) throw new Error("Hourly trend data missing");

    const points: AirTrendPoint[] = times.map((time, index) => ({
      time,
      pm2_5: finiteOrNull(raw.hourly?.pm2_5?.[index]),
      us_aqi: finiteOrNull(raw.hourly?.us_aqi?.[index]),
    }));

    const currentTime = typeof raw.current?.time === "string" ? raw.current.time : null;
    const currentHourPrefix = currentTime ? currentTime.slice(0, 13) : null;

    let past24h: AirTrendPoint[] = [];
    let next48h: AirTrendPoint[] = [];

    if (currentHourPrefix) {
      past24h = points.filter((p) => p.time.slice(0, 13) <= currentHourPrefix).slice(-25);
      next48h = points.filter((p) => p.time.slice(0, 13) >= currentHourPrefix).slice(0, 48);
    }
    if (past24h.length === 0 && next48h.length === 0) {
      const splitIdx = Math.min(24, points.length);
      past24h = points.slice(0, splitIdx);
      next48h = points.slice(Math.max(0, splitIdx - 1), splitIdx + 47);
    }

    const value: AirTrendData = {
      sourceStatus: "live",
      currentTime,
      points,
      past24h,
      next48h,
    };
    trendsCache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    if (cached) return { ...cached.value, sourceStatus: "cached" };
    return unavailableTrends();
  }
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
