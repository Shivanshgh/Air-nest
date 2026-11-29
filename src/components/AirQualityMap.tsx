"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LocateFixed, Map as MapIcon } from "lucide-react";
import { AQI_BANDS, getAqiBand } from "@/lib/aq-bands";
import type { AirQualityData, ComparedCity, Language } from "@/lib/types";
import type { CityAqEntry } from "@/components/CityComparison";

type ClickedPointState = {
  latitude: number;
  longitude: number;
  loading: boolean;
  data: AirQualityData | null;
  error: boolean;
};

const copy = {
  en: {
    eyebrow: "Interactive air quality map",
    title: "Explore readings on the map",
    subtitle: "Colored by US AQI band. Click any marker for details, or click anywhere on the map to check live AQI.",
    activeCity: "Active city",
    comparedCity: "Compared city",
    clickedPoint: "Selected map point",
    loadingPoint: "Checking Open-Meteo AQI at clicked coordinates…",
    unavailable: "AQI unavailable at this point",
    useLocation: "Use this location",
    fitView: "Center markers",
    bandUnknown: "Unavailable",
    pm25Prefix: "PM₂.₅:",
    aqiPrefix: "US AQI:",
    clickHint: "Click anywhere on the map to sample live Open-Meteo air quality.",
  },
  hi: {
    eyebrow: "इंटरैक्टिव वायु गुणवत्ता मानचित्र",
    title: "मानचित्र पर वायु गुणवत्ता देखें",
    subtitle: "US AQI श्रेणी के अनुसार रंग। विवरण के लिए मार्कर पर क्लिक करें या किसी भी स्थान का लाइव AQI देखने के लिए मानचित्र पर क्लिक करें।",
    activeCity: "सक्रिय शहर",
    comparedCity: "तुलना शहर",
    clickedPoint: "चुना गया मानचित्र बिंदु",
    loadingPoint: "चुने गए निर्देशांकों पर Open-Meteo AQI जाँचा जा रहा है…",
    unavailable: "इस स्थान पर AQI उपलब्ध नहीं है",
    useLocation: "यह स्थान चुनें",
    fitView: "मार्कर केंद्रित करें",
    bandUnknown: "अनुपलब्ध",
    pm25Prefix: "PM₂.₅:",
    aqiPrefix: "US AQI:",
    clickHint: "लाइव Open-Meteo वायु गुणवत्ता देखने के लिए मानचित्र पर कहीं भी क्लिक करें।",
  },
};

function createPopupElement(title: string, badge: string, aqiLine: string, pm25Line: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.style.minWidth = "160px";
  wrap.style.fontFamily = "var(--sans), system-ui, sans-serif";

  const heading = document.createElement("strong");
  heading.textContent = title;
  heading.style.display = "block";
  heading.style.fontSize = "12px";
  heading.style.color = "#1a2421";

  const sub = document.createElement("div");
  sub.textContent = badge;
  sub.style.fontSize = "10px";
  sub.style.color = "#527d6e";
  sub.style.margin = "2px 0 6px";

  const row1 = document.createElement("div");
  row1.textContent = aqiLine;
  row1.style.fontSize = "11px";
  row1.style.fontWeight = "700";
  row1.style.color = "#1a2421";

  const row2 = document.createElement("div");
  row2.textContent = pm25Line;
  row2.style.fontSize = "11px";
  row2.style.color = "#4b5b54";
  row2.style.marginTop = "2px";

  wrap.append(heading, sub, row1, row2);
  return wrap;
}

export default function AirQualityMap({
  activeLocation,
  activeAq,
  comparedCities,
  comparedData,
  onSelectLocation,
  language,
}: {
  activeLocation: { city: string; latitude: number; longitude: number };
  activeAq: AirQualityData | null;
  comparedCities: ComparedCity[];
  comparedData: Record<string, CityAqEntry>;
  onSelectLocation: (loc: { city: string; latitude: number; longitude: number }) => void;
  language: Language;
}) {
  const t = copy[language];
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const clickLayerRef = useRef<L.LayerGroup | null>(null);
  const clickAbortRef = useRef<AbortController | null>(null);
  const [clickedPoint, setClickedPoint] = useState<ClickedPointState | null>(null);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || mapInstanceRef.current) return;

    const map = L.map(el, {
      center: [activeLocation.latitude, activeLocation.longitude],
      zoom: 6,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    const markerLayer = L.layerGroup().addTo(map);
    const clickLayer = L.layerGroup().addTo(map);

    map.on("click", async (ev: L.LeafletMouseEvent) => {
      const lat = Number(ev.latlng.lat.toFixed(4));
      const lon = Number(ev.latlng.lng.toFixed(4));

      if (clickAbortRef.current) {
        clickAbortRef.current.abort();
      }
      const controller = new AbortController();
      clickAbortRef.current = controller;

      setClickedPoint({ latitude: lat, longitude: lon, loading: true, data: null, error: false });

      try {
        const res = await fetch(`/api/aqi?lat=${lat}&lon=${lon}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("AQI fetch failed");
        const payload = (await res.json()) as AirQualityData & { data?: AirQualityData };
        const data = payload.data ?? payload;
        const isUnavailable = data.sourceStatus === "unavailable" || data.aqi === null;
        setClickedPoint({ latitude: lat, longitude: lon, loading: false, data, error: isUnavailable });
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setClickedPoint({ latitude: lat, longitude: lon, loading: false, data: null, error: true });
        }
      }
    });

    mapInstanceRef.current = map;
    markerLayerRef.current = markerLayer;
    clickLayerRef.current = clickLayer;

    return () => {
      if (clickAbortRef.current) clickAbortRef.current.abort();
      map.remove();
      mapInstanceRef.current = null;
      markerLayerRef.current = null;
      clickLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints: [number, number][] = [];

    const addMarker = (
      title: string,
      badge: string,
      lat: number,
      lon: number,
      data: AirQualityData | null,
      isActive: boolean
    ) => {
      const aqi = data?.aqi ?? null;
      const pm25 = data?.pm2_5 ?? null;
      const band = getAqiBand(aqi);
      const color = band?.color ?? "#7e8b87";

      const marker = L.circleMarker([lat, lon], {
        radius: isActive ? 11 : 9,
        color: "#ffffff",
        weight: isActive ? 2.5 : 2,
        fillColor: color,
        fillOpacity: 0.94,
      });

      const aqiLine =
        aqi !== null && band
          ? `${t.aqiPrefix} ${Math.round(aqi)} (${band.label[language]})`
          : `${t.aqiPrefix} ${t.bandUnknown}`;
      const pm25Line =
        pm25 !== null ? `${t.pm25Prefix} ${pm25.toFixed(1)} µg/m³` : `${t.pm25Prefix} —`;

      marker.bindPopup(createPopupElement(title, badge, aqiLine, pm25Line));
      marker.addTo(layer);
      boundsPoints.push([lat, lon]);
    };

    addMarker(
      activeLocation.city,
      t.activeCity,
      activeLocation.latitude,
      activeLocation.longitude,
      activeAq,
      true
    );

    for (const c of comparedCities) {
      const sameAsActive =
        Math.abs(c.latitude - activeLocation.latitude) < 0.02 &&
        Math.abs(c.longitude - activeLocation.longitude) < 0.02;
      if (sameAsActive) continue;
      addMarker(
        c.city,
        t.comparedCity,
        c.latitude,
        c.longitude,
        comparedData[c.id]?.data ?? null,
        false
      );
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 8, { animate: false });
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [40, 40], maxZoom: 9, animate: false });
    }
  }, [activeLocation, activeAq, comparedCities, comparedData, language, t.activeCity, t.aqiPrefix, t.bandUnknown, t.comparedCity, t.pm25Prefix]);

  useEffect(() => {
    const layer = clickLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!clickedPoint) return;

    const aqi = clickedPoint.data?.aqi ?? null;
    const pm25 = clickedPoint.data?.pm2_5 ?? null;
    const band = getAqiBand(aqi);
    const color = clickedPoint.loading ? "#1f4d3f" : band?.color ?? "#7e8b87";

    const marker = L.circleMarker([clickedPoint.latitude, clickedPoint.longitude], {
      radius: 9,
      color: "#1a2421",
      weight: 2,
      dashArray: "3 2",
      fillColor: color,
      fillOpacity: 0.9,
    });

    const aqiLine = clickedPoint.loading
      ? t.loadingPoint
      : aqi !== null && band
        ? `${t.aqiPrefix} ${Math.round(aqi)} (${band.label[language]})`
        : t.unavailable;
    const pm25Line =
      pm25 !== null ? `${t.pm25Prefix} ${pm25.toFixed(1)} µg/m³` : `${t.pm25Prefix} —`;

    marker.bindPopup(
      createPopupElement(
        `${clickedPoint.latitude.toFixed(2)}, ${clickedPoint.longitude.toFixed(2)}`,
        t.clickedPoint,
        aqiLine,
        pm25Line
      )
    );
    marker.addTo(layer);
    marker.openPopup();
  }, [clickedPoint, language, t.aqiPrefix, t.clickedPoint, t.loadingPoint, t.pm25Prefix, t.unavailable]);

  function recenterMap() {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pts: [number, number][] = [[activeLocation.latitude, activeLocation.longitude]];
    for (const c of comparedCities) {
      pts.push([c.latitude, c.longitude]);
    }
    if (pts.length <= 1) {
      map.setView(pts[0], 8);
    } else {
      map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 9 });
    }
  }

  const clickedBand = clickedPoint?.data?.aqi != null ? getAqiBand(clickedPoint.data.aqi) : null;

  return (
    <section aria-label={t.eyebrow} className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ee] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#527d6e]">
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {t.eyebrow}
          </div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[18px] font-bold tracking-tight text-[#1a2421]">
            {t.title}
          </h2>
          <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={recenterMap}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dbe4dd] bg-[#f7f9f7] px-3.5 py-2 text-[12px] font-semibold text-[#1f4d3f] transition-colors hover:bg-[#eef4f0]"
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          {t.fitView}
        </button>
      </div>

      <div
        ref={mapElRef}
        className="mt-4 h-[320px] w-full overflow-hidden rounded-xl border border-[#dfe6e0] sm:h-[390px]"
      />

      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#52625c]">
        {AQI_BANDS.map((band) => (
          <span key={band.id} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: band.color }} aria-hidden="true" />
            {band.label[language]}
          </span>
        ))}
      </div>

      <div className="mt-3.5 rounded-xl border border-[#eaece9] bg-[#f7f9f7] p-3.5">
        {!clickedPoint ? (
          <p className="text-[12px] text-[#64746e]">{t.clickHint}</p>
        ) : clickedPoint.loading ? (
          <p className="text-[12px] font-medium text-[#1f4d3f]">{t.loadingPoint}</p>
        ) : clickedPoint.error || clickedPoint.data?.aqi == null ? (
          <p className="text-[12px] text-[#8d4935]">
            {clickedPoint.latitude.toFixed(2)}, {clickedPoint.longitude.toFixed(2)} — {t.unavailable}
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[12px] text-[#1a2421]">
              <strong className="font-semibold tabular-nums">
                {clickedPoint.latitude.toFixed(2)}, {clickedPoint.longitude.toFixed(2)}
              </strong>{" "}
              <span className="tabular-nums">
                · {t.aqiPrefix}{" "}
                <strong style={{ color: clickedBand?.color ?? "#1a2421" }}>
                  {Math.round(clickedPoint.data.aqi)}
                </strong>{" "}
                {clickedBand ? `(${clickedBand.label[language]})` : ""} · {t.pm25Prefix}{" "}
                <strong>
                  {clickedPoint.data.pm2_5 != null ? `${clickedPoint.data.pm2_5.toFixed(1)} µg/m³` : "—"}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onSelectLocation({
                  city: `${clickedPoint.latitude.toFixed(2)}, ${clickedPoint.longitude.toFixed(2)}`,
                  latitude: clickedPoint.latitude,
                  longitude: clickedPoint.longitude,
                })
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#cbe0d4] bg-[#ebf3ee] px-3.5 py-1.5 text-[12px] font-semibold text-[#1f4d3f] hover:bg-[#deece4]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.useLocation}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
