"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ChevronDown, Crosshair, Loader2, MapPin, Search, X } from "lucide-react";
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
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#dfe6e0] bg-white px-3 text-[12px] font-medium text-[#1f312b] shadow-2xs transition-colors hover:border-[#bfd0c7] hover:bg-[#f8faf8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3f]/30"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2d6a56]" aria-hidden="true" />
        <span className="max-w-[125px] truncate sm:max-w-[200px]">{city}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#6e7d77] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.changeLocation}
          className="absolute right-0 top-12 z-40 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-[#e2e8e3] bg-white p-3.5 shadow-lg shadow-[#162922]/8"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1a2421]">
              <MapPin className="h-3.5 w-3.5 text-[#1f4d3f]" aria-hidden="true" />
              {t.changeLocation}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.close}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64746e] transition-colors hover:bg-[#f2f5f3] hover:text-[#1a2421]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#74837d]" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="h-10 w-full rounded-xl border border-[#dfe6e0] bg-[#f7f9f7] pl-9 pr-3 text-[13px] text-[#1a2421] placeholder:text-[#7e8c86] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleGeolocate}
            disabled={geoBusy}
            className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#d6e3dc] bg-[#eff5f1] px-3 text-[12px] font-semibold text-[#1f4d3f] transition-colors hover:bg-[#e3eee8] disabled:opacity-60"
          >
            {geoBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {geoBusy ? t.locating : t.useMyLocation}
          </button>

          {geoError && (
            <p role="alert" className="mt-2.5 rounded-xl border border-[#f0d9cf] bg-[#fdf6f3] px-3 py-2 text-[11px] text-[#8d4935]">
              {geoError}
            </p>
          )}

          {searching && (
            <p className="mt-2.5 flex items-center gap-1.5 px-1 text-[11px] text-[#64746e]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              {t.searching}
            </p>
          )}

          {!searching && searchError && (
            <p className="mt-2.5 px-1 text-[11px] text-[#73807a]">{searchError}</p>
          )}

          {results.length > 0 && (
            <ul
              role="listbox"
              aria-label={t.searchLabel}
              className="mt-2.5 max-h-56 divide-y divide-[#eff3f0] overflow-y-auto rounded-xl border border-[#e4eae5]"
            >
              {results.map((item, idx) => (
                <li key={`${item.name}-${item.latitude}-${item.longitude}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    onClick={() => selectResult(item)}
                    className={`flex min-h-[44px] w-full flex-col justify-center px-3 py-2 text-left transition-colors ${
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
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
