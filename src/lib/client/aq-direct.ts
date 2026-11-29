"use client";

import type {
  AirQualityData,
  AirTrendData,
  AirTrendPoint,
  ForecastPoint,
  UnavailableReason,
} from "@/lib/types";

const DIRECT_TIMEOUT_MS = 10_000;

function isValidCoordinates(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function aqiCategory(value: number | null): string {
  if (value === null) return "Unavailable";
  if (value <= 50) return "Good";
  if (value <= 100) return "Moderate";
  if (value <= 150) return "Unhealthy for sensitive groups";
  if (value <= 200) return "Unhealthy";
  if (value <= 300) return "Very unhealthy";
  return "Hazardous";
}

function unavailableData(reason: UnavailableReason): AirQualityData {
  return {
    aqi: null,
    category: "Unavailable",
    pm2_5: null,
    pm10: null,
    temperatureC: null,
    humidityPercent: null,
    windSpeedKmh: null,
    sourceStatus: "unavailable",
    reason,
    observedAt: null,
    forecast: { points: [] },
  };
}

function classifyBrowserError(err: unknown, status: number | null): UnavailableReason {
  if (status === 429) return "rate_limited";
  if (status !== null && status >= 400 && status < 500) return "bad_response";
  if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) {
    return "timeout";
  }
  if (err instanceof SyntaxError) return "bad_response";
  return "network";
}

async function fetchDirectWeather(
  latitude: number,
  longitude: number
): Promise<{ temperatureC: number | null; humidityPercent: number | null; windSpeedKmh: number | null }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "temperature_2m,relative_humidity_2m,wind_speed_10m",
      timezone: "auto",
    }).toString();
    const res = await fetch(url.toString(), { cache: "no-store", signal: controller.signal });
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
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchDirectOpenMeteoAirQuality(
  latitude: number,
  longitude: number
): Promise<AirQualityData> {
  if (!isValidCoordinates(latitude, longitude)) {
    return unavailableData("invalid_coordinates");
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), DIRECT_TIMEOUT_MS);
  let status: number | null = null;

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

    const [res, weather] = await Promise.all([
      fetch(url.toString(), { cache: "no-store", signal: controller.signal }),
      fetchDirectWeather(latitude, longitude),
    ]);
    status = res.status;
    if (!res.ok) {
      return unavailableData(classifyBrowserError(null, status));
    }

    const raw = (await res.json()) as {
      current?: { time?: string; us_aqi?: number; pm2_5?: number; pm10?: number };
      hourly?: { time?: string[]; pm2_5?: (number | null)[]; us_aqi?: (number | null)[] };
    };
    const current = raw.current;
    if (!current || typeof current.us_aqi !== "number" || !Number.isFinite(current.us_aqi)) {
      return unavailableData("bad_response");
    }

    const points: ForecastPoint[] = (raw.hourly?.time ?? []).slice(0, 24).map((time, index) => ({
      time,
      pm2_5: finiteOrNull(raw.hourly?.pm2_5?.[index]),
      us_aqi: finiteOrNull(raw.hourly?.us_aqi?.[index]),
    }));

    return {
      aqi: finiteOrNull(current.us_aqi),
      category: aqiCategory(finiteOrNull(current.us_aqi)),
      pm2_5: finiteOrNull(current.pm2_5),
      pm10: finiteOrNull(current.pm10),
      temperatureC: weather.temperatureC,
      humidityPercent: weather.humidityPercent,
      windSpeedKmh: weather.windSpeedKmh,
      sourceStatus: "live (direct)",
      observedAt: typeof current.time === "string" ? current.time : null,
      forecast: { points },
    };
  } catch (err) {
    return unavailableData(classifyBrowserError(err, status));
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchAirQualityWithFallback(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<AirQualityData> {
  if (!isValidCoordinates(latitude, longitude)) {
    return unavailableData("invalid_coordinates");
  }

  let serverReason: UnavailableReason | undefined;

  try {
    const res = await fetch(`/api/aqi?lat=${latitude}&lon=${longitude}`, {
      cache: "no-store",
      signal,
    });
    if (res.status === 400) {
      return unavailableData("invalid_coordinates");
    }
    if (res.ok) {
      const payload = (await res.json()) as AirQualityData & { data?: AirQualityData };
      const data = payload.data ?? payload;
      if (data && data.sourceStatus !== "unavailable" && data.aqi !== null) {
        return data;
      }
      serverReason = data?.reason;
    } else {
      serverReason = res.status === 429 ? "rate_limited" : "network";
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError" && signal?.aborted) {
      throw err;
    }
    serverReason = "network";
  }

  // Server returned unavailable or errored -> direct browser fallback to Open-Meteo
  const direct = await fetchDirectOpenMeteoAirQuality(latitude, longitude);
  if (direct.sourceStatus !== "unavailable") {
    return direct;
  }

  return unavailableData(direct.reason ?? serverReason ?? "network");
}

export async function fetchTrendsWithFallback(
  latitude: number,
  longitude: number
): Promise<AirTrendData> {
  if (!isValidCoordinates(latitude, longitude)) {
    return {
      sourceStatus: "unavailable",
      reason: "invalid_coordinates",
      currentTime: null,
      points: [],
      past24h: [],
      next48h: [],
    };
  }

  let serverReason: UnavailableReason | undefined;
  try {
    const res = await fetch(`/api/aqi/trends?lat=${latitude}&lon=${longitude}`, {
      cache: "no-store",
    });
    if (res.status === 400) {
      return {
        sourceStatus: "unavailable",
        reason: "invalid_coordinates",
        currentTime: null,
        points: [],
        past24h: [],
        next48h: [],
      };
    }
    if (res.ok) {
      const data = (await res.json()) as AirTrendData;
      if (data.sourceStatus !== "unavailable" && data.points.length > 0) {
        return data;
      }
      serverReason = data.reason;
    }
  } catch {
    serverReason = "network";
  }

  // Direct browser fallback for hourly trends if server failed
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), DIRECT_TIMEOUT_MS);
  let status: number | null = null;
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
    const res = await fetch(url.toString(), { cache: "no-store", signal: controller.signal });
    status = res.status;
    if (!res.ok) {
      return {
        sourceStatus: "unavailable",
        reason: classifyBrowserError(null, status),
        currentTime: null,
        points: [],
        past24h: [],
        next48h: [],
      };
    }
    const raw = (await res.json()) as {
      current?: { time?: string };
      hourly?: { time?: string[]; pm2_5?: (number | null)[]; us_aqi?: (number | null)[] };
    };
    const times = raw.hourly?.time ?? [];
    if (times.length === 0) {
      return {
        sourceStatus: "unavailable",
        reason: "bad_response",
        currentTime: null,
        points: [],
        past24h: [],
        next48h: [],
      };
    }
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
    return {
      sourceStatus: "live",
      currentTime,
      points,
      past24h,
      next48h,
    };
  } catch (err) {
    return {
      sourceStatus: "unavailable",
      reason: classifyBrowserError(err, status) ?? serverReason ?? "network",
      currentTime: null,
      points: [],
      past24h: [],
      next48h: [],
    };
  } finally {
    window.clearTimeout(timer);
  }
}
