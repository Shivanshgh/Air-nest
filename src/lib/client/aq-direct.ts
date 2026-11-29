"use client";

import type {
  AirQualityData,
  AirTrendData,
  AirTrendPoint,
  ForecastPoint,
  UnavailableReason,
} from "@/lib/types";

const DIRECT_TIMEOUT_MS = 10_000;
const FRESH_CACHE_MS = 15 * 60 * 1000;
const STALE_CACHE_MS = 6 * 60 * 60 * 1000;
const AQ_STORAGE_PREFIX = "airnest-aq-cache-v1:";
const TRENDS_STORAGE_PREFIX = "airnest-trends-cache-v1:";

type StoredEntry<T> = {
  savedAt: number;
  data: T;
};

const inFlightAq = new Map<string, Promise<AirQualityData>>();
const inFlightTrends = new Map<string, Promise<AirTrendData>>();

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

function roundedKey(latitude: number, longitude: number): string {
  return `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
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

function unavailableTrends(reason: UnavailableReason): AirTrendData {
  return {
    sourceStatus: "unavailable",
    reason,
    currentTime: null,
    points: [],
    past24h: [],
    next48h: [],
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

function readStored<T>(storageKey: string): StoredEntry<T> | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredEntry<T>;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.data) return null;
    if (Date.now() - parsed.savedAt > STALE_CACHE_MS) {
      window.localStorage.removeItem(storageKey);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStored<T>(storageKey: string, data: T): number {
  const savedAt = Date.now();
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify({ savedAt, data }));
    }
  } catch {
    // Ignore quota / private mode storage errors.
  }
  return savedAt;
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

async function fetchServerAirQualityFallback(
  latitude: number,
  longitude: number
): Promise<AirQualityData> {
  try {
    const res = await fetch(`/api/aqi?lat=${latitude}&lon=${longitude}`, { cache: "no-store" });
    if (res.status === 400) return unavailableData("invalid_coordinates");
    if (res.status === 429) return unavailableData("rate_limited");
    if (!res.ok) return unavailableData("network");
    const payload = (await res.json()) as AirQualityData & { data?: AirQualityData };
    return payload.data ?? payload;
  } catch {
    return unavailableData("network");
  }
}

export async function fetchAirQualityWithFallback(
  latitude: number,
  longitude: number,
  options?: { forceRefresh?: boolean; signal?: AbortSignal }
): Promise<AirQualityData> {
  if (!isValidCoordinates(latitude, longitude)) {
    return unavailableData("invalid_coordinates");
  }

  const key = roundedKey(latitude, longitude);
  const storageKey = `${AQ_STORAGE_PREFIX}${key}`;
  const stored = readStored<AirQualityData>(storageKey);

  if (!options?.forceRefresh && stored && Date.now() - stored.savedAt < FRESH_CACHE_MS) {
    return { ...stored.data, cachedAt: stored.savedAt };
  }

  const dedupeKey = `${key}:${options?.forceRefresh ? "force" : "std"}`;
  let promise = inFlightAq.get(dedupeKey);

  if (!promise) {
    promise = (async () => {
      // 1. Browser-first direct call to Open-Meteo
      const direct = await fetchDirectOpenMeteoAirQuality(latitude, longitude);
      if (direct.sourceStatus !== "unavailable" && direct.aqi !== null) {
        const savedAt = writeStored(storageKey, direct);
        return { ...direct, cachedAt: savedAt };
      }

      // 2. Fallback to /api/aqi server route if direct browser call failed
      const server = await fetchServerAirQualityFallback(latitude, longitude);
      if (server && (server.sourceStatus === "live" || server.sourceStatus === "cached") && server.aqi !== null) {
        const savedAt = writeStored(storageKey, server);
        return { ...server, cachedAt: server.cachedAt ?? savedAt };
      }

      const bestReason = server?.reason ?? direct.reason ?? "network";

      // 3. Stale localStorage cache (up to 6h) or server stale cache
      if (stored && Date.now() - stored.savedAt <= STALE_CACHE_MS) {
        return {
          ...stored.data,
          sourceStatus: "stale" as const,
          reason: bestReason,
          cachedAt: stored.savedAt,
        };
      }
      if (server && server.sourceStatus === "stale" && server.aqi !== null) {
        return server;
      }

      return unavailableData(bestReason);
    })().finally(() => {
      inFlightAq.delete(dedupeKey);
    });

    inFlightAq.set(dedupeKey, promise);
  }

  if (!options?.signal) {
    return promise;
  }

  if (options.signal.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  return new Promise<AirQualityData>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    options.signal?.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (res) => {
        options.signal?.removeEventListener("abort", onAbort);
        resolve(res);
      },
      (err) => {
        options.signal?.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

async function fetchDirectOpenMeteoTrends(
  latitude: number,
  longitude: number
): Promise<AirTrendData> {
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
      return unavailableTrends(classifyBrowserError(null, status));
    }
    const raw = (await res.json()) as {
      current?: { time?: string };
      hourly?: { time?: string[]; pm2_5?: (number | null)[]; us_aqi?: (number | null)[] };
    };
    const times = raw.hourly?.time ?? [];
    if (times.length === 0) {
      return unavailableTrends("bad_response");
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
      sourceStatus: "live (direct)",
      currentTime,
      points,
      past24h,
      next48h,
    };
  } catch (err) {
    return unavailableTrends(classifyBrowserError(err, status));
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchTrendsWithFallback(
  latitude: number,
  longitude: number,
  options?: { forceRefresh?: boolean }
): Promise<AirTrendData> {
  if (!isValidCoordinates(latitude, longitude)) {
    return unavailableTrends("invalid_coordinates");
  }

  const key = roundedKey(latitude, longitude);
  const storageKey = `${TRENDS_STORAGE_PREFIX}${key}`;
  const stored = readStored<AirTrendData>(storageKey);

  if (!options?.forceRefresh && stored && Date.now() - stored.savedAt < FRESH_CACHE_MS) {
    return { ...stored.data, cachedAt: stored.savedAt };
  }

  const dedupeKey = `${key}:${options?.forceRefresh ? "force" : "std"}`;
  const existing = inFlightTrends.get(dedupeKey);
  if (existing) return existing;

  const promise = (async (): Promise<AirTrendData> => {
    // 1. Browser-first direct Open-Meteo call
    const direct = await fetchDirectOpenMeteoTrends(latitude, longitude);
    if (direct.sourceStatus !== "unavailable" && direct.points.length > 0) {
      const savedAt = writeStored(storageKey, direct);
      return { ...direct, cachedAt: savedAt };
    }

    // 2. Fallback to /api/aqi/trends server route
    let server: AirTrendData | null = null;
    try {
      const res = await fetch(`/api/aqi/trends?lat=${latitude}&lon=${longitude}`, { cache: "no-store" });
      if (res.ok) {
        server = (await res.json()) as AirTrendData;
        if (server && (server.sourceStatus === "live" || server.sourceStatus === "cached") && server.points.length > 0) {
          const savedAt = writeStored(storageKey, server);
          return { ...server, cachedAt: server.cachedAt ?? savedAt };
        }
      }
    } catch {
      // Server fallback unreachable
    }

    const bestReason = server?.reason ?? direct.reason ?? "network";

    if (stored && Date.now() - stored.savedAt <= STALE_CACHE_MS) {
      return {
        ...stored.data,
        sourceStatus: "stale",
        reason: bestReason,
        cachedAt: stored.savedAt,
      };
    }
    if (server && server.sourceStatus === "stale" && server.points.length > 0) {
      return server;
    }

    return unavailableTrends(bestReason);
  })().finally(() => {
    inFlightTrends.delete(dedupeKey);
  });

  inFlightTrends.set(dedupeKey, promise);
  return promise;
}
