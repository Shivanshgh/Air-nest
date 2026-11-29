"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { GeoLocationResult, Language } from "@/lib/types";

const labels = {
  en: {
    changeLocation: "Change active location",
    searchLabel: "Search city",
    searchPlaceholder: "Search city, region, or country…",
    useMyLocation: "Use my location",
    locating: "Detecting location…",
    searching: "Searching cities…",
    noMatches: "No matching cities found.",
    lookupFailed: "City search is temporarily unavailable.",
    unsupported: "Geolocation is not supported by this browser.",
    permissionDenied: "Location permission was denied. Please allow access or search for your city.",
    unavailable: "Could not determine your position. Try searching for your city instead.",
    currentLocation: "Current location",
    close: "Close location picker",
  },
  hi: {
    changeLocation: "सक्रिय स्थान बदलें",
    searchLabel: "शहर खोजें",
    searchPlaceholder: "शहर, राज्य या देश खोजें…",
    useMyLocation: "मेरा स्थान उपयोग करें",
    locating: "स्थान खोज रहे हैं…",
    searching: "शहर खोज रहे हैं…",
    noMatches: "कोई मिलता-जुलता शहर नहीं मिला।",
    lookupFailed: "शहर खोज अभी उपलब्ध नहीं है।",
    unsupported: "यह ब्राउज़र लोकेशन का समर्थन नहीं करता।",
    permissionDenied: "स्थान की अनुमति अस्वीकार की गई। कृपया अनुमति दें या शहर खोजें।",
    unavailable: "आपका स्थान नहीं मिल सका। कृपया शहर खोजें।",
    currentLocation: "वर्तमान स्थान",
    close: "स्थान चयन बंद करें",
  },
};

export function LocationSwitcher({
  city,
  language,
  onSelectLocation,
}: {
  city: string;
  language: Language;
  onSelectLocation: (loc: { city: string; latitude: number; longitude: number }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoLocationResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const t = labels[language];

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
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
      try {
        const res = await fetch(`/api/geocode?name=${encodeURIComponent(trimmed)}&count=6`, {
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
  }, [query, open, t.lookupFailed, t.noMatches]);

  function selectResult(item: GeoLocationResult) {
    const label = [item.name, item.admin1, item.country].filter(Boolean).join(", ");
    onSelectLocation({
      city: label,
      latitude: Number(item.latitude.toFixed(4)),
      longitude: Number(item.longitude.toFixed(4)),
    });
    setOpen(false);
    setQuery("");
    setGeoError(null);
  }

  function handleGeolocate() {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(t.unsupported);
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoBusy(false);
        onSelectLocation({
          city: t.currentLocation,
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
        setOpen(false);
      },
      (err) => {
        setGeoBusy(false);
        if (err.code === 1) {
          setGeoError(t.permissionDenied);
        } else {
          setGeoError(t.unavailable);
        }
      },
      { timeout: 8000, maximumAge: 60000 }
    );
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
      selectResult(results[activeIndex]);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={t.changeLocation}
        className="location-tag hover:border-[#cddad3] focus:outline-none focus:ring-2 focus:ring-[#3a8274]/30"
      >
        <i />
        <span className="max-w-[140px] truncate sm:max-w-[200px]">{city}</span>
        <span className="text-[10px] text-[#7e8b87]" aria-hidden="true">
          ⌄
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.changeLocation}
          className="absolute right-0 top-10 z-30 w-[min(320px,calc(100vw-24px))] rounded-xl border border-[#e3eae5] bg-white p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#25312e]">
              <span aria-hidden="true" className="text-[#3a8274]">⌖</span>
              {t.changeLocation}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.close}
              className="rounded px-1.5 py-0.5 text-[14px] leading-none text-[#7e8b87] hover:bg-[#f3f7f3] hover:text-[#202c2a]"
            >
              ×
            </button>
          </div>

          <div className="relative flex items-center">
            <span aria-hidden="true" className="pointer-events-none absolute left-2.5 text-[14px] text-[#83938a]">⌕</span>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="h-9 w-full rounded-lg border border-[#dfe6e1] bg-[#f8faf8] pl-8 pr-3 text-[12px] text-[#202c2a] placeholder:text-[#8c9992] focus:border-[#3a8274] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleGeolocate}
            disabled={geoBusy}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#dce8e1] bg-[#f1f6f3] px-3 py-2 text-[11px] font-semibold text-[#2a665a] hover:bg-[#e7f0eb] disabled:opacity-60"
          >
            <span aria-hidden="true">◎</span>
            {geoBusy ? t.locating : t.useMyLocation}
          </button>

          {geoError && (
            <p role="alert" className="mt-2 rounded-md bg-[#fff7f4] px-2.5 py-1.5 text-[10px] text-[#98634f]">
              {geoError}
            </p>
          )}

          {searching && <p className="mt-2 px-1 text-[10px] text-[#7e8b87]">{t.searching}</p>}

          {!searching && searchError && (
            <p className="mt-2 px-1 text-[10px] text-[#89958f]">{searchError}</p>
          )}

          {results.length > 0 && (
            <ul
              role="listbox"
              aria-label={t.searchLabel}
              className="mt-2 max-h-56 divide-y divide-[#eff2ef] overflow-y-auto rounded-lg border border-[#e7ece8]"
            >
              {results.map((item, idx) => (
                <li key={`${item.name}-${item.latitude}-${item.longitude}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    onClick={() => selectResult(item)}
                    className={`flex w-full flex-col px-3 py-2 text-left transition-colors ${
                      idx === activeIndex ? "bg-[#eaf2ee]" : "hover:bg-[#f6f8f5]"
                    }`}
                  >
                    <span className="text-[12px] font-semibold text-[#25312e]">{item.name}</span>
                    <span className="text-[10px] text-[#7e8b87]">
                      {[item.admin1, item.country].filter(Boolean).join(", ") || `${item.latitude.toFixed(2)}, ${item.longitude.toFixed(2)}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
