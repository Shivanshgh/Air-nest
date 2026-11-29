import type {
  AirQualityData,
  AirTrendData,
  AirTrendPoint,
  ForecastPoint,
  UnavailableReason,
} from "@/lib/types";

const CACHE_MS = 15 * 60 * 1000;
const STALE_MS = 6 * 60 * 60 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 10 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 2;
const BACKOFF_BASE_MS = 400;
const USER_AGENT = "AirNest/1.0 (+https://airnest.app; household-aqi-planner)";

type CacheEntry = { at: number; value: AirQualityData };
const cache = new Map<string, CacheEntry>();

type TrendCacheEntry = { at: number; value: AirTrendData };
const trendsCache = new Map<string, TrendCacheEntry>();

// Shared in-memory cooldown after HTTP 429 from Open-Meteo on this server instance.
let rateLimitedUntil = 0;

export function isValidCoordinates(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function aqiCategory(value: number | null): string {
  if (value === null) return "Unavailable";
  if (value <= 50) return "Good";
  if (value <= 100) return "Moderate";
  if (value <= 150) return "Unhealthy for sensitive groups";
  if (value <= 200) return "Unhealthy";
  if (value <= 300) return "Very unhealthy";
  return "Hazardous";
}

function unavailable(reason: UnavailableReason): AirQualityData {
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

class UpstreamFetchError extends Error {
  readonly reason: UnavailableReason;
  readonly status: number | null;
  readonly bodySnippet: string;

  constructor(
    message: string,
    reason: UnavailableReason,
    status: number | null = null,
    bodySnippet = ""
  ) {
    super(message);
    this.name = "UpstreamFetchError";
    this.reason = reason;
    this.status = status;
    this.bodySnippet = bodySnippet;
  }
}

function classifyErrorReason(err: unknown): UnavailableReason {
  if (err instanceof UpstreamFetchError) return err.reason;
  if (err instanceof Error) {
    if (err.name === "AbortError" || err.name === "TimeoutError" || /abort|timeout/i.test(err.message)) {
      return "timeout";
    }
    if (err instanceof SyntaxError) {
      return "bad_response";
    }
  }
  return "network";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry<T>(url: URL, label: string): Promise<T> {
  const now = Date.now();
  if (now < rateLimitedUntil) {
    const remainingSec = Math.ceil((rateLimitedUntil - now) / 1000);
    console.warn(`[aq:${label}] Skipping upstream call during 429 cooldown (${remainingSec}s remaining)`, {
      url: url.toString(),
    });
    throw new UpstreamFetchError("Open-Meteo rate-limit cooldown active", "rate_limited", 429);
  }

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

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
        const bodySnippet = (await response.text().catch(() => "")).slice(0, 300);
        const status = response.status;

        // Do NOT retry on HTTP 429 — record a 10-minute cooldown and return rate_limited immediately.
        if (status === 429) {
          rateLimitedUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
          console.error(`[aq:${label}] Upstream HTTP 429 — entering 10m cooldown`, {
            url: url.toString(),
            status,
            bodySnippet,
            errorName: "UpstreamRateLimited",
            errorMessage: "HTTP 429",
            elapsedMs,
            attempt: attempt + 1,
            cooldownMs: RATE_LIMIT_COOLDOWN_MS,
          });
          throw new UpstreamFetchError("Open-Meteo rate limit exceeded (HTTP 429)", "rate_limited", 429, bodySnippet);
        }

        const reason: UnavailableReason = status >= 500 ? "network" : "bad_response";
        const shouldRetry = status >= 500 && attempt < MAX_RETRIES;

        console.error(`[aq:${label}] Upstream HTTP ${status}`, {
          url: url.toString(),
          status,
          bodySnippet,
          errorName: "UpstreamHTTPStatus",
          errorMessage: `HTTP ${status}`,
          elapsedMs,
          attempt: attempt + 1,
          willRetry: shouldRetry,
        });

        lastError = new UpstreamFetchError(`Open-Meteo returned HTTP ${status}`, reason, status, bodySnippet);
        if (shouldRetry) {
          await sleep(BACKOFF_BASE_MS * Math.pow(3, attempt));
          continue;
        }
        throw lastError;
      }

      try {
        return (await response.json()) as T;
      } catch (parseErr) {
        const errObj = parseErr instanceof Error ? parseErr : new Error(String(parseErr));
        console.error(`[aq:${label}] Failed parsing JSON response`, {
          url: url.toString(),
          status: response.status,
          bodySnippet: "",
          errorName: errObj.name,
          errorMessage: errObj.message,
          elapsedMs,
          attempt: attempt + 1,
        });
        throw new UpstreamFetchError("Malformed JSON from Open-Meteo", "bad_response", response.status);
      }
    } catch (err) {
      if (err instanceof UpstreamFetchError) {
        throw err;
      }
      const elapsedMs = Date.now() - startedAt;
      const errObj = err instanceof Error ? err : new Error(String(err));
      const reason = classifyErrorReason(errObj);
      const shouldRetry = attempt < MAX_RETRIES;

      console.error(`[aq:${label}] Upstream request exception`, {
        url: url.toString(),
        status: null,
        bodySnippet: "",
        errorName: errObj.name,
        errorMessage: errObj.message,
        elapsedMs,
        attempt: attempt + 1,
        willRetry: shouldRetry,
      });

      lastError = new UpstreamFetchError(`${errObj.name}: ${errObj.message}`, reason);
      if (shouldRetry) {
        await sleep(BACKOFF_BASE_MS * Math.pow(3, attempt));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new UpstreamFetchError("Open-Meteo request failed", "network");
}

async function fetchOpenMeteoWeather(
  latitude: number,
  longitude: number
): Promise<{ temperatureC: number | null; humidityPercent: number | null; windSpeedKmh: number | null }> {
  if (Date.now() < rateLimitedUntil) {
    return { temperatureC: null, humidityPercent: null, windSpeedKmh: null };
  }

  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m",
    timezone: "auto",
  }).toString();

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(weatherUrl, {
      cache: "no-store",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    const elapsedMs = Date.now() - startedAt;

    if (!res.ok) {
      const bodySnippet = (await res.text().catch(() => "")).slice(0, 300);
      console.error("[aq:weather] Upstream HTTP error", {
        url: weatherUrl.toString(),
        status: res.status,
        bodySnippet,
        errorName: "UpstreamHTTPStatus",
        errorMessage: `HTTP ${res.status}`,
        elapsedMs,
      });
      return { temperatureC: null, humidityPercent: null, windSpeedKmh: null };
    }

    const raw = (await res.json()) as {
      current?: { temperature_2m?: number; relative_humidity_2m?: number; wind_speed_10m?: number };
    };
    return {
      temperatureC: finiteOrNull(raw.current?.temperature_2m),
      humidityPercent: finiteOrNull(raw.current?.relative_humidity_2m),
      windSpeedKmh: finiteOrNull(raw.current?.wind_speed_10m),
    };
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const errObj = err instanceof Error ? err : new Error(String(err));
    console.error("[aq:weather] Upstream weather fetch failed", {
      url: weatherUrl.toString(),
      status: null,
      bodySnippet: "",
      errorName: errObj.name,
      errorMessage: errObj.message,
      elapsedMs,
    });
    return { temperatureC: null, humidityPercent: null, windSpeedKmh: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function getAirQuality(latitude: number, longitude: number): Promise<AirQualityData> {
  if (!isValidCoordinates(latitude, longitude)) {
    console.warn("[aq:aqi] Rejected invalid coordinates", { latitude, longitude });
    return unavailable("invalid_coordinates");
  }

  const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.at < CACHE_MS) {
    return { ...cached.value, sourceStatus: "cached", cachedAt: cached.at };
  }

  if (now < rateLimitedUntil) {
    if (cached && now - cached.at <= STALE_MS) {
      return { ...cached.value, sourceStatus: "stale", reason: "rate_limited", cachedAt: cached.at };
    }
    return unavailable("rate_limited");
  }

  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "us_aqi,pm2_5,pm10",
    hourly: "pm2_5,us_aqi",
    forecast_hours: "24",
    timezone: "auto",
  }).toString();

  const startedAt = Date.now();
  try {
    const [raw, weather] = await Promise.all([
      fetchJsonWithRetry<{
        current?: { time?: string; us_aqi?: number; pm2_5?: number; pm10?: number };
        hourly?: { time?: string[]; pm2_5?: (number | null)[]; us_aqi?: (number | null)[] };
      }>(url, "aqi"),
      fetchOpenMeteoWeather(latitude, longitude),
    ]);

    const current = raw.current;
    if (!current || !Number.isFinite(current.us_aqi)) {
      const elapsedMs = Date.now() - startedAt;
      const bodySnippet = JSON.stringify(raw).slice(0, 300);
      console.error("[aq:aqi] Missing numeric current.us_aqi in Open-Meteo response", {
        url: url.toString(),
        status: 200,
        bodySnippet,
        errorName: "InvalidPayloadShape",
        errorMessage: "current.us_aqi missing or non-finite",
        elapsedMs,
      });
      throw new UpstreamFetchError("AQI missing from response", "bad_response", 200, bodySnippet);
    }

    const points: ForecastPoint[] = (raw.hourly?.time ?? []).slice(0, 24).map((time, index) => ({
      time,
      pm2_5: finiteOrNull(raw.hourly?.pm2_5?.[index]),
      us_aqi: finiteOrNull(raw.hourly?.us_aqi?.[index]),
    }));

    const fetchedAt = Date.now();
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
      cachedAt: fetchedAt,
      forecast: { points },
    };
    cache.set(key, { at: fetchedAt, value });
    return value;
  } catch (err) {
    const reason = classifyErrorReason(err);
    if (cached) {
      const age = Date.now() - cached.at;
      if (age < CACHE_MS) {
        return { ...cached.value, sourceStatus: "cached", cachedAt: cached.at };
      }
      if (age <= STALE_MS) {
        console.warn("[aq:aqi] Serving stale cached reading after upstream failure", {
          key,
          cacheAgeMs: age,
          reason,
        });
        return { ...cached.value, sourceStatus: "stale", reason, cachedAt: cached.at };
      }
      cache.delete(key);
    }
    return unavailable(reason);
  }
}

export async function getAirQualityTrends(latitude: number, longitude: number): Promise<AirTrendData> {
  if (!isValidCoordinates(latitude, longitude)) {
    console.warn("[aq:trends] Rejected invalid coordinates", { latitude, longitude });
    return unavailableTrends("invalid_coordinates");
  }

  const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const now = Date.now();
  const cached = trendsCache.get(key);
  if (cached && now - cached.at < CACHE_MS) {
    return { ...cached.value, sourceStatus: "cached", cachedAt: cached.at };
  }

  if (now < rateLimitedUntil) {
    if (cached && now - cached.at <= STALE_MS) {
      return { ...cached.value, sourceStatus: "stale", reason: "rate_limited", cachedAt: cached.at };
    }
    return unavailableTrends("rate_limited");
  }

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

  const startedAt = Date.now();
  try {
    const raw = await fetchJsonWithRetry<{
      current?: { time?: string };
      hourly?: { time?: string[]; pm2_5?: (number | null)[]; us_aqi?: (number | null)[] };
    }>(url, "trends");

    const times = raw.hourly?.time ?? [];
    if (times.length === 0) {
      const elapsedMs = Date.now() - startedAt;
      const bodySnippet = JSON.stringify(raw).slice(0, 300);
      console.error("[aq:trends] Hourly trend data missing", {
        url: url.toString(),
        status: 200,
        bodySnippet,
        errorName: "InvalidPayloadShape",
        errorMessage: "hourly.time array is empty",
        elapsedMs,
      });
      throw new UpstreamFetchError("Hourly trend data missing", "bad_response", 200, bodySnippet);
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

    const fetchedAt = Date.now();
    const value: AirTrendData = {
      sourceStatus: "live",
      currentTime,
      cachedAt: fetchedAt,
      points,
      past24h,
      next48h,
    };
    trendsCache.set(key, { at: fetchedAt, value });
    return value;
  } catch (err) {
    const reason = classifyErrorReason(err);
    if (cached) {
      const age = Date.now() - cached.at;
      if (age < CACHE_MS) {
        return { ...cached.value, sourceStatus: "cached", cachedAt: cached.at };
      }
      if (age <= STALE_MS) {
        console.warn("[aq:trends] Serving stale cached trends after upstream failure", {
          key,
          cacheAgeMs: age,
          reason,
        });
        return { ...cached.value, sourceStatus: "stale", reason, cachedAt: cached.at };
      }
      trendsCache.delete(key);
    }
    return unavailableTrends(reason);
  }
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
