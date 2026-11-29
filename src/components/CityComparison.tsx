"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { getAqiBand } from "@/lib/aq-bands";
import type { AirQualityData, ComparedCity, GeoLocationResult, Language } from "@/lib/types";

const MAX_CITIES = 3;

const copy = {
  en: {
    eyebrow: "SIDE-BY-SIDE COMPARISON",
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
    retry: "Retry",
    remove: "Remove",
    refreshAll: "Refresh all",
    live: "Live",
    cached: "Cached",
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
    retry: "पुनः प्रयास",
    remove: "हटाएँ",
    refreshAll: "सभी रीफ्रेश करें",
    live: "लाइव",
    cached: "कैश्ड",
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

  // Determine best/worst AQI among cities with valid numeric AQI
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
    <section aria-label={t.eyebrow} className="rounded-xl border border-[#e7ece8] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eff2ef] pb-4">
        <div>
          <div className="text-[9px] font-bold tracking-[1.28px] text-[#9aa8a1]">{t.eyebrow}</div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[18px] font-bold tracking-tight text-[#25312e]">
            {t.title}
          </h2>
          <p className="mt-1 text-[11px] text-[#7e8b85]">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold tabular-nums text-[#4b665d]">
            {comparedCities.length}/{MAX_CITIES} {t.slotsUsed}
          </span>
          {comparedCities.length > 0 && (
            <button
              type="button"
              onClick={onRefreshAll}
              className="min-h-[36px] rounded-lg border border-[#dce6df] bg-[#f6f9f7] px-3 py-1.5 text-[11px] font-semibold text-[#2a665a] hover:bg-[#eaf2ee]"
            >
              ↻ {t.refreshAll}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start" ref={boxRef}>
        <div className="relative flex-1">
          <label htmlFor="compare-city-search" className="sr-only">
            {t.searchLabel}
          </label>
          <div className="relative flex items-center">
            <span aria-hidden="true" className="pointer-events-none absolute left-3 text-[15px] text-[#83938a]">
              ⌕
            </span>
            <input
              id="compare-city-search"
              type="search"
              value={query}
              disabled={atLimit}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={atLimit ? t.limitReached : t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="h-11 w-full rounded-lg border border-[#dfe6e1] bg-[#f8faf8] pl-9 pr-3 text-[12px] text-[#202c2a] placeholder:text-[#8c9992] focus:border-[#3a8274] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f2f4f2] disabled:text-[#8b9690]"
            />
          </div>

          {searching && <p className="mt-1.5 text-[10px] text-[#7e8b87]">{t.searching}</p>}
          {!searching && searchError && <p className="mt-1.5 text-[10px] text-[#89958f]">{searchError}</p>}
          {duplicateNote && (
            <p role="status" className="mt-1.5 text-[10px] text-[#98634f]">
              {duplicateNote}
            </p>
          )}

          {results.length > 0 && !atLimit && (
            <ul
              role="listbox"
              aria-label={t.searchLabel}
              className="mt-1.5 max-h-56 divide-y divide-[#eff2ef] overflow-y-auto rounded-lg border border-[#dfe6e1] bg-white shadow-md"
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
                      className={`flex min-h-[44px] w-full flex-col justify-center px-3 py-2 text-left transition-colors ${
                        idx === activeIndex ? "bg-[#eaf2ee]" : "hover:bg-[#f6f8f5]"
                      }`}
                    >
                      <span className="text-[12px] font-semibold text-[#25312e]">{item.name}</span>
                      <span className="text-[10px] text-[#7e8b87]">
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
            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border border-[#d6e4dc] bg-[#f1f6f3] px-3.5 py-2 text-[11px] font-semibold text-[#2a665a] hover:bg-[#e7f0eb]"
          >
            + {t.addCurrent}
          </button>
        )}
      </div>

      {comparedCities.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-[#dfe7e1] bg-[#fafbf9] p-5 text-center">
          <strong className="block text-[12px] text-[#25312e]">{t.emptyTitle}</strong>
          <p className="mt-1 text-[10px] text-[#7e8b85]">{t.emptyDesc}</p>
        </div>
      ) : (
        <>
          {/* Mobile: stacked cards */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:hidden">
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
                <article key={city.id} className="rounded-lg border border-[#e7ece8] bg-[#fafbfa] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-[family-name:var(--display)] text-[14px] font-bold text-[#202c2a]">
                        {city.city}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#7e8b87]">
                        {isActive && <span className="font-semibold text-[#2a665a]">{t.activeBadge}</span>}
                        {isActive && data && <span aria-hidden="true">·</span>}
                        {data && !isUnavailable && (
                          <span>{data.sourceStatus === "cached" ? t.cached : t.live}</span>
                        )}
                        {isBest && (
                          <span className="font-bold text-[#2d7a5e]">· ★ {t.bestNow}</span>
                        )}
                        {isWorst && (
                          <span className="font-bold text-[#b43731]">· ▲ {t.worstNow}</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCity(city.id)}
                      aria-label={`${t.remove} ${city.city}`}
                      className="min-h-[40px] min-w-[40px] rounded-md border border-[#e4eae5] bg-white px-2.5 text-[11px] font-medium text-[#6f7d77] hover:text-[#202c2a]"
                    >
                      {t.remove}
                    </button>
                  </div>

                  {isLoading ? (
                    <p className="mt-3 text-[11px] text-[#7e8b87]">{t.loading}</p>
                  ) : isUnavailable ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-[#f0ded6] bg-[#fff7f4] px-3 py-2 text-[11px] text-[#98634f]">
                      <span>{t.unavailable}</span>
                      <button
                        type="button"
                        onClick={() => onRetryCity(city)}
                        className="min-h-[36px] rounded border border-[#e8d2c8] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#94634f]"
                      >
                        {t.retry}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#ebf0ec] pt-3">
                      <div>
                        <span className="block text-[9px] text-[#7e8b87]">US AQI</span>
                        <strong className="mt-0.5 block font-[family-name:var(--display)] text-[20px] font-bold tabular-nums text-[#202c2a]">
                          {data?.aqi != null ? Math.round(data.aqi) : "—"}
                        </strong>
                        {band && (
                          <span
                            className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold"
                            style={{ color: band.color }}
                          >
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: band.color }} aria-hidden="true" />
                            {band.label[language]}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="block text-[9px] text-[#7e8b87]">PM₂.₅</span>
                        <strong className="mt-0.5 block font-[family-name:var(--display)] text-[17px] font-bold tabular-nums text-[#202c2a]">
                          {data?.pm2_5 != null ? `${data.pm2_5.toFixed(1)}` : "—"}
                        </strong>
                        <span className="text-[9px] text-[#8b9690]">µg/m³</span>
                      </div>
                      <div>
                        <span className="block text-[9px] text-[#7e8b87]">PM₁₀</span>
                        <strong className="mt-0.5 block font-[family-name:var(--display)] text-[17px] font-bold tabular-nums text-[#202c2a]">
                          {data?.pm10 != null ? `${data.pm10.toFixed(1)}` : "—"}
                        </strong>
                        <span className="text-[9px] text-[#8b9690]">µg/m³</span>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop: comparison table */}
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#e7ece8] text-[10px] font-bold uppercase tracking-wider text-[#89958f]">
                  <th className="py-2.5 pr-3">{t.colCity}</th>
                  <th className="px-3 py-2.5">{t.colAqi}</th>
                  <th className="px-3 py-2.5 text-right">{t.colPm25}</th>
                  <th className="px-3 py-2.5 text-right">{t.colPm10}</th>
                  <th className="px-3 py-2.5">{t.colStatus}</th>
                  <th className="py-2.5 pl-3 text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eff2ef]">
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
                    <tr key={city.id} className="hover:bg-[#fafcfa]">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[#202c2a]">{city.city}</div>
                        <div className="mt-0.5 text-[10px] text-[#7e8b87]">
                          {isActive ? `${t.activeBadge}` : `${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}`}
                          {data && !isUnavailable ? ` · ${data.sourceStatus === "cached" ? t.cached : t.live}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {isLoading ? (
                          <span className="text-[11px] text-[#7e8b87]">{t.loading}</span>
                        ) : isUnavailable ? (
                          <span className="text-[11px] font-medium text-[#98634f]">{t.unavailable}</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-[family-name:var(--display)] text-[16px] font-bold tabular-nums text-[#202c2a]">
                              {data?.aqi != null ? Math.round(data.aqi) : "—"}
                            </span>
                            {band && (
                              <span
                                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
                                style={{
                                  color: band.color,
                                  backgroundColor: band.bgColor,
                                  borderColor: band.borderColor,
                                }}
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: band.color }}
                                  aria-hidden="true"
                                />
                                {band.label[language]}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#25312e]">
                        {isLoading ? "…" : isUnavailable || data?.pm2_5 == null ? "—" : data.pm2_5.toFixed(1)}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#25312e]">
                        {isLoading ? "…" : isUnavailable || data?.pm10 == null ? "—" : data.pm10.toFixed(1)}
                      </td>
                      <td className="px-3 py-3">
                        {isBest ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f3ee] px-2.5 py-0.5 text-[10px] font-bold text-[#2d7a5e]">
                            ★ {t.bestNow}
                          </span>
                        ) : isWorst ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#fbeaea] px-2.5 py-0.5 text-[10px] font-bold text-[#b43731]">
                            ▲ {t.worstNow}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#8c9992]">—</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {isUnavailable && (
                            <button
                              type="button"
                              onClick={() => onRetryCity(city)}
                              className="rounded-md border border-[#e8d2c8] bg-[#fff7f4] px-2.5 py-1 text-[10px] font-semibold text-[#94634f] hover:bg-[#fdeee8]"
                            >
                              {t.retry}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveCity(city.id)}
                            aria-label={`${t.remove} ${city.city}`}
                            className="rounded-md border border-[#e4eae5] bg-white px-2.5 py-1 text-[10px] font-medium text-[#6f7d77] hover:bg-[#f6f8f5] hover:text-[#202c2a]"
                          >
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
