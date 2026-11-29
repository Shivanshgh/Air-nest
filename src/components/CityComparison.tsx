"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ArrowLeftRight, Loader2, Plus, RefreshCw, Search, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { getAqiBand } from "@/lib/aq-bands";
import type { AirQualityData, ComparedCity, GeoLocationResult, Language } from "@/lib/types";

const MAX_CITIES = 3;

const copy = {
  en: {
    eyebrow: "Side-by-side comparison",
    title: "Compare up to 3 cities",
    subtitle: "Live Open-Meteo readings fetched in parallel so you can compare outdoor air right now.",
    searchLabel: "Add a city to compare",
    searchPlaceholder: "Search city to add (e.g. Mumbai, London, Tokyo)…",
    limitReached: "Maximum of 3 cities reached. Remove one to add another.",
    slotsUsed: "cities selected",
    addCurrent: "Add active location",
    searching: "Searching cities…",
    noMatches: "No matching cities found.",
    lookupFailed: "City search is temporarily unavailable.",
    alreadyAdded: "This city is already in your comparison.",
    emptyTitle: "No cities added for comparison yet",
    emptyDesc: "Search above or add your active city to compare US AQI, PM₂.₅, and PM₁₀ side by side.",
    bestNow: "Best right now",
    worstNow: "Worst right now",
    loading: "Loading…",
    unavailable: "Unavailable",
    rateLimited: "Rate limited by Open-Meteo. Retry shortly.",
    retry: "Retry",
    remove: "Remove",
    refreshAll: "Refresh all",
    live: "Live (server)",
    liveDirect: "Live (direct)",
    cached: "Live (server)",
    stale: "Stale",
    colCity: "City",
    colAqi: "US AQI & Band",
    colPm25: "PM₂.₅ (µg/m³)",
    colPm10: "PM₁₀ (µg/m³)",
    colStatus: "Comparison",
    colActions: "Action",
    activeBadge: "Active city",
  },
  hi: {
    eyebrow: "शहरों की तुलना",
    title: "अधिकतम 3 शहरों की तुलना करें",
    subtitle: "Open-Meteo के लाइव माप समानांतर में प्राप्त होते हैं ताकि आप बाहर की हवा की तुलना कर सकें।",
    searchLabel: "तुलना के लिए शहर जोड़ें",
    searchPlaceholder: "जोड़ने के लिए शहर खोजें (जैसे मुंबई, जयपुर, टोक्यो)…",
    limitReached: "अधिकतम 3 शहर चुने जा चुके हैं। दूसरा जोड़ने के लिए एक हटाएँ।",
    slotsUsed: "शहर चुने गए",
    addCurrent: "सक्रिय स्थान जोड़ें",
    searching: "शहर खोज रहे हैं…",
    noMatches: "कोई मिलता-जुलता शहर नहीं मिला।",
    lookupFailed: "शहर खोज अभी उपलब्ध नहीं है।",
    alreadyAdded: "यह शहर पहले से तुलना में शामिल है।",
    emptyTitle: "तुलना के लिए अभी कोई शहर नहीं जोड़ा गया है",
    emptyDesc: "US AQI, PM₂.₅ और PM₁₀ की तुलना के लिए ऊपर शहर खोजें या अपना सक्रिय स्थान जोड़ें।",
    bestNow: "अभी सबसे बेहतर",
    worstNow: "अभी सबसे खराब",
    loading: "लोड हो रहा है…",
    unavailable: "अनुपलब्ध",
    rateLimited: "Open-Meteo ने अनुरोध सीमित किए। कुछ क्षण बाद प्रयास करें।",
    retry: "पुनः प्रयास",
    remove: "हटाएँ",
    refreshAll: "सभी रीफ्रेश करें",
    live: "लाइव (सर्वर)",
    liveDirect: "लाइव (डायरेक्ट)",
    cached: "लाइव (सर्वर)",
    stale: "पुराना डेटा",
    colCity: "शहर",
    colAqi: "US AQI व श्रेणी",
    colPm25: "PM₂.₅ (µg/m³)",
    colPm10: "PM₁₀ (µg/m³)",
    colStatus: "तुलना",
    colActions: "कार्रवाई",
    activeBadge: "सक्रिय शहर",
  },
};

export type CityAqEntry = {
  loading: boolean;
  data: AirQualityData | null;
  error: boolean;
};

export function CityComparison({
  activeLocation,
  comparedCities,
  comparedData,
  onAddCity,
  onRemoveCity,
  onRetryCity,
  onRefreshAll,
  language,
}: {
  activeLocation: { city: string; latitude: number; longitude: number };
  comparedCities: ComparedCity[];
  comparedData: Record<string, CityAqEntry>;
  onAddCity: (city: ComparedCity) => void;
  onRemoveCity: (id: string) => void;
  onRetryCity: (city: ComparedCity) => void;
  onRefreshAll: () => void;
  language: Language;
}) {
  const t = copy[language];
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoLocationResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [duplicateNote, setDuplicateNote] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  const atLimit = comparedCities.length >= MAX_CITIES;

  const activeAlreadyCompared = useMemo(
    () =>
      comparedCities.some(
        (c) =>
          Math.abs(c.latitude - activeLocation.latitude) < 0.02 &&
          Math.abs(c.longitude - activeLocation.longitude) < 0.02
      ),
    [comparedCities, activeLocation.latitude, activeLocation.longitude]
  );

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setResults([]);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (atLimit || trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setSearching(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      setDuplicateNote(null);
      try {
        const res = await fetch(`/api/geocode?name=${encodeURIComponent(trimmed)}&count=5`, {
          signal: controller.signal,
        });
        if (res.status === 404) {
          setResults([]);
          setSearchError(t.noMatches);
          return;
        }
        if (!res.ok) {
          setResults([]);
          setSearchError(t.lookupFailed);
          return;
        }
        const payload = (await res.json()) as { results?: GeoLocationResult[] };
        const list = Array.isArray(payload.results) ? payload.results : [];
        setResults(list);
        setActiveIndex(list.length > 0 ? 0 : -1);
        if (list.length === 0) setSearchError(t.noMatches);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setResults([]);
          setSearchError(t.lookupFailed);
        }
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, atLimit, t.lookupFailed, t.noMatches]);

  function addLocationItem(cityName: string, latitude: number, longitude: number) {
    if (atLimit) return;
    const lat = Number(latitude.toFixed(4));
    const lon = Number(longitude.toFixed(4));
    const exists = comparedCities.some(
      (c) => Math.abs(c.latitude - lat) < 0.02 && Math.abs(c.longitude - lon) < 0.02
    );
    if (exists) {
      setDuplicateNote(t.alreadyAdded);
      return;
    }
    onAddCity({
      id: `${lat.toFixed(3)},${lon.toFixed(3)}`,
      city: cityName,
      latitude: lat,
      longitude: lon,
    });
    setQuery("");
    setResults([]);
    setDuplicateNote(null);
    setActiveIndex(-1);
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((idx) => (idx + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((idx) => (idx <= 0 ? results.length - 1 : idx - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      const item = results[activeIndex];
      const label = [item.name, item.admin1, item.country].filter(Boolean).join(", ");
      addLocationItem(label, item.latitude, item.longitude);
    } else if (e.key === "Escape") {
      setResults([]);
      setActiveIndex(-1);
    }
  }

  const { minAqi, maxAqi, hasRank } = useMemo(() => {
    const validAqis: number[] = [];
    for (const c of comparedCities) {
      const aqi = comparedData[c.id]?.data?.aqi;
      if (typeof aqi === "number" && Number.isFinite(aqi)) {
        validAqis.push(aqi);
      }
    }
    if (validAqis.length < 2) {
      return { minAqi: null as number | null, maxAqi: null as number | null, hasRank: false };
    }
    const min = Math.min(...validAqis);
    const max = Math.max(...validAqis);
    return { minAqi: min, maxAqi: max, hasRank: min !== max };
  }, [comparedCities, comparedData]);

  return (
    <section aria-label={t.eyebrow} className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ee] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#527d6e]">
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            {t.eyebrow}
          </div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[18px] font-bold tracking-tight text-[#1a2421]">
            {t.title}
          </h2>
          <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-semibold tabular-nums text-[#465c53]">
            {comparedCities.length}/{MAX_CITIES} {t.slotsUsed}
          </span>
          {comparedCities.length > 0 && (
            <button
              type="button"
              onClick={onRefreshAll}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#dbe4dd] bg-[#f7f9f7] px-3.5 py-2 text-[12px] font-semibold text-[#1f4d3f] transition-colors hover:bg-[#eef4f0]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.refreshAll}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-start" ref={boxRef}>
        <div className="relative flex-1">
          <label htmlFor="compare-city-search" className="sr-only">
            {t.searchLabel}
          </label>
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#73827c]" aria-hidden="true" />
            <input
              id="compare-city-search"
              type="search"
              value={query}
              disabled={atLimit}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={atLimit ? t.limitReached : t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="h-11 w-full rounded-xl border border-[#dfe6e0] bg-[#f7f9f7] pl-10 pr-3 text-[13px] text-[#1a2421] placeholder:text-[#7e8c86] focus:border-[#1f4d3f] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f1f3f1] disabled:text-[#7e8c86]"
            />
          </div>

          {searching && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#64746e]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              {t.searching}
            </p>
          )}
          {!searching && searchError && <p className="mt-2 text-[11px] text-[#73807a]">{searchError}</p>}
          {duplicateNote && (
            <p role="status" className="mt-2 text-[11px] font-medium text-[#8d4935]">
              {duplicateNote}
            </p>
          )}

          {results.length > 0 && !atLimit && (
            <ul
              role="listbox"
              aria-label={t.searchLabel}
              className="mt-2 max-h-56 divide-y divide-[#eff3f0] overflow-y-auto rounded-xl border border-[#dfe6e0] bg-white shadow-lg"
            >
              {results.map((item, idx) => {
                const fullLabel = [item.name, item.admin1, item.country].filter(Boolean).join(", ");
                return (
                  <li key={`${item.name}-${item.latitude}-${item.longitude}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={idx === activeIndex}
                      onClick={() => addLocationItem(fullLabel, item.latitude, item.longitude)}
                      className={`flex min-h-[44px] w-full flex-col justify-center px-3.5 py-2 text-left transition-colors ${
                        idx === activeIndex ? "bg-[#eef5f1]" : "hover:bg-[#f7f9f7]"
                      }`}
                    >
                      <span className="text-[13px] font-semibold text-[#1a2421]">{item.name}</span>
                      <span className="text-[11px] text-[#64746e]">
                        {[item.admin1, item.country].filter(Boolean).join(", ") ||
                          `${item.latitude.toFixed(2)}, ${item.longitude.toFixed(2)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {!atLimit && !activeAlreadyCompared && (
          <button
            type="button"
            onClick={() => addLocationItem(activeLocation.city, activeLocation.latitude, activeLocation.longitude)}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d6e3dc] bg-[#eff5f1] px-4 py-2 text-[12px] font-semibold text-[#1f4d3f] transition-colors hover:bg-[#e3eee8]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.addCurrent}
          </button>
        )}
      </div>

      {comparedCities.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[#d9e2dc] bg-[#fafbfa] p-6 text-center">
          <strong className="block font-[family-name:var(--display)] text-[14px] text-[#1a2421]">{t.emptyTitle}</strong>
          <p className="mt-1 text-[12px] text-[#64746e]">{t.emptyDesc}</p>
        </div>
      ) : (
        <>
          {/* Mobile: stacked cards */}
          <div className="mt-5 grid grid-cols-1 gap-3 md:hidden">
            {comparedCities.map((city) => {
              const entry = comparedData[city.id];
              const isLoading = !entry || entry.loading;
              const data = entry?.data ?? null;
              const isUnavailable = !isLoading && (entry?.error || !data || data.sourceStatus === "unavailable" || data.aqi === null);
              const band = data?.aqi != null ? getAqiBand(data.aqi) : null;
              const isBest = hasRank && data?.aqi != null && data.aqi === minAqi;
              const isWorst = hasRank && data?.aqi != null && data.aqi === maxAqi;
              const isActive =
                Math.abs(city.latitude - activeLocation.latitude) < 0.02 &&
                Math.abs(city.longitude - activeLocation.longitude) < 0.02;

              return (
                <article key={city.id} className="rounded-xl border border-[#e4eae5] bg-[#fafbfa] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-[family-name:var(--display)] text-[15px] font-bold text-[#1a2421]">
                        {city.city}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64746e]">
                        {isActive && <span className="font-semibold text-[#1f4d3f]">{t.activeBadge}</span>}
                        {isActive && data && <span aria-hidden="true">·</span>}
                        {data && !isUnavailable && (
                          <span>
                            {data.sourceStatus === "live (direct)"
                              ? t.liveDirect
                              : data.sourceStatus === "stale"
                                ? t.stale
                                : data.sourceStatus === "cached"
                                  ? t.cached
                                  : t.live}
                          </span>
                        )}
                        {isBest && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1f4d3f]">
                            · <TrendingDown className="h-3 w-3" aria-hidden="true" /> {t.bestNow}
                          </span>
                        )}
                        {isWorst && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#b43731]">
                            · <TrendingUp className="h-3 w-3" aria-hidden="true" /> {t.worstNow}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCity(city.id)}
                      aria-label={`${t.remove} ${city.city}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#e2e8e3] bg-white px-3 text-[12px] font-medium text-[#5c6c65] hover:text-[#1a2421]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {isLoading ? (
                    <div className="mt-3 h-14 animate-pulse rounded-lg bg-[#edf1ee]" />
                  ) : isUnavailable ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#f0d9cf] bg-[#fdf6f3] px-3.5 py-2.5 text-[12px] text-[#8d4935]">
                      <span>{data?.reason === "rate_limited" ? t.rateLimited : t.unavailable}</span>
                      <button
                        type="button"
                        onClick={() => onRetryCity(city)}
                        className="min-h-[36px] rounded-lg border border-[#e8cdc1] bg-white px-3 py-1 text-[11px] font-semibold text-[#8d4935]"
                      >
                        {t.retry}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#e8eeea] pt-3">
                      <div>
                        <span className="block text-[11px] text-[#64746e]">US AQI</span>
                        <strong className="mt-0.5 block font-[family-name:var(--display)] text-[22px] font-bold tabular-nums text-[#1a2421]">
                          {data?.aqi != null ? Math.round(data.aqi) : "—"}
                        </strong>
                        {band && (
                          <span className="mt-0.5 block text-[11px] font-semibold" style={{ color: band.color }}>
                            {band.label[language]}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#64746e]">PM₂.₅</span>
                        <strong className="mt-0.5 block font-[family-name:var(--display)] text-[18px] font-bold tabular-nums text-[#1a2421]">
                          {data?.pm2_5 != null ? data.pm2_5.toFixed(1) : "—"}
                        </strong>
                        <span className="text-[11px] text-[#73827c]">µg/m³</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#64746e]">PM₁₀</span>
                        <strong className="mt-0.5 block font-[family-name:var(--display)] text-[18px] font-bold tabular-nums text-[#1a2421]">
                          {data?.pm10 != null ? data.pm10.toFixed(1) : "—"}
                        </strong>
                        <span className="text-[11px] text-[#73827c]">µg/m³</span>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop: comparison table */}
          <div className="mt-5 hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#e4eae5] text-[11px] font-semibold uppercase tracking-wider text-[#64746e]">
                  <th className="py-3 pr-3">{t.colCity}</th>
                  <th className="px-3 py-3">{t.colAqi}</th>
                  <th className="px-3 py-3 text-right">{t.colPm25}</th>
                  <th className="px-3 py-3 text-right">{t.colPm10}</th>
                  <th className="px-3 py-3">{t.colStatus}</th>
                  <th className="py-3 pl-3 text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2ee]">
                {comparedCities.map((city) => {
                  const entry = comparedData[city.id];
                  const isLoading = !entry || entry.loading;
                  const data = entry?.data ?? null;
                  const isUnavailable =
                    !isLoading && (entry?.error || !data || data.sourceStatus === "unavailable" || data.aqi === null);
                  const band = data?.aqi != null ? getAqiBand(data.aqi) : null;
                  const isBest = hasRank && data?.aqi != null && data.aqi === minAqi;
                  const isWorst = hasRank && data?.aqi != null && data.aqi === maxAqi;
                  const isActive =
                    Math.abs(city.latitude - activeLocation.latitude) < 0.02 &&
                    Math.abs(city.longitude - activeLocation.longitude) < 0.02;

                  return (
                    <tr key={city.id} className="transition-colors hover:bg-[#f9fbf9]">
                      <td className="py-3.5 pr-3">
                        <div className="font-semibold text-[#1a2421]">{city.city}</div>
                        <div className="mt-0.5 text-[11px] text-[#64746e] tabular-nums">
                          {isActive ? t.activeBadge : `${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}`}
                          {data && !isUnavailable
                            ? ` · ${
                                data.sourceStatus === "live (direct)"
                                  ? t.liveDirect
                                  : data.sourceStatus === "stale"
                                    ? t.stale
                                    : data.sourceStatus === "cached"
                                      ? t.cached
                                      : t.live
                              }`
                            : ""}
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        {isLoading ? (
                          <div className="h-5 w-24 animate-pulse rounded bg-[#edf1ee]" />
                        ) : isUnavailable ? (
                          <span className="text-[12px] font-medium text-[#8d4935]">
                            {data?.reason === "rate_limited" ? t.rateLimited : t.unavailable}
                          </span>
                        ) : (
                          <div className="flex items-center gap-2.5">
                            <span className="font-[family-name:var(--display)] text-[17px] font-bold tabular-nums text-[#1a2421]">
                              {data?.aqi != null ? Math.round(data.aqi) : "—"}
                            </span>
                            {band && (
                              <span
                                className="rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold"
                                style={{
                                  color: band.color,
                                  backgroundColor: band.bgColor,
                                  borderColor: band.borderColor,
                                }}
                              >
                                {band.label[language]}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-[#1a2421]">
                        {isLoading ? "…" : isUnavailable || data?.pm2_5 == null ? "—" : data.pm2_5.toFixed(1)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-[#1a2421]">
                        {isLoading ? "…" : isUnavailable || data?.pm10 == null ? "—" : data.pm10.toFixed(1)}
                      </td>
                      <td className="px-3 py-3.5">
                        {isBest ? (
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1f4d3f]">
                            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" /> {t.bestNow}
                          </span>
                        ) : isWorst ? (
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#b43731]">
                            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> {t.worstNow}
                          </span>
                        ) : (
                          <span className="text-[12px] text-[#7e8c86]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {isUnavailable && (
                            <button
                              type="button"
                              onClick={() => onRetryCity(city)}
                              className="rounded-lg border border-[#e8cdc1] bg-[#fdf6f3] px-3 py-1.5 text-[11px] font-semibold text-[#8d4935] hover:bg-[#fae9e2]"
                            >
                              {t.retry}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveCity(city.id)}
                            aria-label={`${t.remove} ${city.city}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8e3] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#5c6c65] hover:bg-[#f6f8f6] hover:text-[#1a2421]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.remove}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
