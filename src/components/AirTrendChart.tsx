"use client";

import { useMemo, useState } from "react";
import { getAqiBand } from "@/lib/aq-bands";
import type { AirTrendData, AirTrendPoint, Language, SmogBudget } from "@/lib/types";

type RangeMode = "72h" | "past24h" | "next48h";
type MetricMode = "us_aqi" | "pm2_5";

const copy = {
  en: {
    eyebrow: "HOURLY AIR QUALITY TRENDS",
    title: "Past 24h & next 48h outlook",
    subtitle: "Open-Meteo hourly observations and forecasts in the city's local time, colored by US AQI band.",
    range72: "72h view",
    rangePast24: "Past 24h",
    rangeNext48: "Next 48h",
    metricAqi: "US AQI",
    metricPm25: "PM₂.₅ (µg/m³)",
    now: "Now",
    min: "Minimum",
    max: "Maximum",
    avg: "Average",
    loading: "Loading hourly trends…",
    unavailable: "Hourly trend data is unavailable right now.",
    retry: "Retry",
    insightTitle: "Best outdoor window in the next 24h",
    insightUnavailable: "Not enough upcoming hourly data to calculate a clean outdoor window.",
    live: "Live",
    cached: "Cached",
    budgetTiePrefix: "Smog Budget context:",
    budgetReferenceLabel: "of your 100 µg·h/m³ daily reference",
    inspectPrompt: "Hover or tap a point on the chart to inspect hourly values.",
    bandLegend: "Band colors",
  },
  hi: {
    eyebrow: "प्रति घंटे वायु गुणवत्ता रुझान",
    title: "पिछले 24 घंटे और अगले 48 घंटे का अनुमान",
    subtitle: "Open-Meteo के प्रति घंटे माप व पूर्वानुमान (शहर के स्थानीय समय में), US AQI श्रेणी के रंगों के साथ।",
    range72: "72 घंटे",
    rangePast24: "पिछले 24 घंटे",
    rangeNext48: "अगले 48 घंटे",
    metricAqi: "US AQI",
    metricPm25: "PM₂.₅ (µg/m³)",
    now: "अभी",
    min: "न्यूनतम",
    max: "अधिकतम",
    avg: "औसत",
    loading: "प्रति घंटे के रुझान लोड हो रहे हैं…",
    unavailable: "प्रति घंटे का रुझान डेटा अभी उपलब्ध नहीं है।",
    retry: "पुनः प्रयास",
    insightTitle: "अगले 24 घंटों में बाहर जाने का सबसे बेहतर समय",
    insightUnavailable: "अगले साफ़ समय की गणना के लिए पर्याप्त प्रति घंटे डेटा उपलब्ध नहीं है।",
    live: "लाइव",
    cached: "कैश्ड",
    budgetTiePrefix: "स्मॉग बजट संदर्भ:",
    budgetReferenceLabel: "आपके 100 µg·h/m³ दैनिक संदर्भ का",
    inspectPrompt: "किसी भी घंटे का विवरण देखने के लिए चार्ट बिंदु पर टैप या होवर करें।",
    bandLegend: "श्रेणी रंग",
  },
};

function formatHourShort(isoLocal: string): string {
  // Format Open-Meteo YYYY-MM-DDTHH:MM strictly deterministically without browser timezone shift
  const hhmm = isoLocal.slice(11, 16);
  return hhmm || isoLocal;
}

function formatDayAndHour(isoLocal: string): string {
  const datePart = isoLocal.slice(5, 10);
  const timePart = isoLocal.slice(11, 16);
  return `${datePart} · ${timePart}`;
}

export function AirTrendChart({
  trends,
  loading,
  onRetry,
  currentPm25,
  smogBudget,
  language,
}: {
  trends: AirTrendData | null;
  loading: boolean;
  onRetry: () => void;
  currentPm25: number | null;
  smogBudget: SmogBudget | null;
  language: Language;
}) {
  const t = copy[language];
  const [range, setRange] = useState<RangeMode>("72h");
  const [metric, setMetric] = useState<MetricMode>("us_aqi");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const series: AirTrendPoint[] = useMemo(() => {
    if (!trends) return [];
    if (range === "past24h") return trends.past24h;
    if (range === "next48h") return trends.next48h;
    return trends.points;
  }, [trends, range]);

  const nowIndex = useMemo(() => {
    if (!trends?.currentTime || series.length === 0) return -1;
    const prefix = trends.currentTime.slice(0, 13);
    const exact = series.findIndex((p) => p.time.slice(0, 13) === prefix);
    if (exact >= 0) return exact;
    if (range === "past24h") return series.length - 1;
    if (range === "next48h") return 0;
    return -1;
  }, [series, trends?.currentTime, range]);

  const stats = useMemo(() => {
    const vals = series
      .map((p) => (metric === "us_aqi" ? p.us_aqi : p.pm2_5))
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (vals.length === 0) return null;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = vals.reduce((acc, v) => acc + v, 0) / vals.length;
    return { min, max, avg };
  }, [series, metric]);

  // Deterministic 2-hour best outdoor window in the upcoming 24 hours
  const insight = useMemo(() => {
    const upcoming = (trends?.next48h ?? []).slice(0, 24);
    if (upcoming.length < 2) return null;
    let bestPair: { start: AirTrendPoint; end: AirTrendPoint; avgPm25: number; avgAqi: number | null } | null = null;
    for (let i = 0; i < upcoming.length - 1; i++) {
      const a = upcoming[i];
      const b = upcoming[i + 1];
      if (a.pm2_5 == null || b.pm2_5 == null) continue;
      const avgPm25 = (a.pm2_5 + b.pm2_5) / 2;
      const avgAqi = a.us_aqi != null && b.us_aqi != null ? (a.us_aqi + b.us_aqi) / 2 : a.us_aqi ?? b.us_aqi ?? null;
      if (!bestPair || avgPm25 < bestPair.avgPm25 - 0.1) {
        bestPair = { start: a, end: b, avgPm25, avgAqi };
      }
    }
    if (!bestPair) return null;

    const ref = smogBudget?.referenceExposure ?? 100;
    const windowBudgetPct = Math.min(100, Math.round((bestPair.avgPm25 / ref) * 100));
    const currentBudgetPct =
      currentPm25 != null ? Math.min(100, Math.round((currentPm25 / ref) * 100)) : null;

    return {
      startLabel: formatHourShort(bestPair.start.time),
      endLabel: formatHourShort(bestPair.end.time),
      avgPm25: Number(bestPair.avgPm25.toFixed(1)),
      avgAqi: bestPair.avgAqi != null ? Math.round(bestPair.avgAqi) : null,
      windowBudgetPct,
      currentBudgetPct,
      alreadyOptimal: currentPm25 != null && currentPm25 <= bestPair.avgPm25 + 1.5,
    };
  }, [trends?.next48h, smogBudget?.referenceExposure, currentPm25]);

  // SVG geometry
  const width = 680;
  const height = 210;
  const pad = { top: 20, right: 16, bottom: 28, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const chartGeometry = useMemo(() => {
    const values = series.map((p) => (metric === "us_aqi" ? p.us_aqi : p.pm2_5));
    const valid = values.filter((v): v is number => v != null && Number.isFinite(v));
    if (valid.length === 0 || series.length === 0) return null;
    const rawMax = Math.max(...valid);
    const yMax = Math.max(metric === "us_aqi" ? 50 : 15, Math.ceil(rawMax * 1.15));
    const yMin = 0;

    const coords = series.map((pt, i) => {
      const val = metric === "us_aqi" ? pt.us_aqi : pt.pm2_5;
      const x =
        series.length === 1
          ? pad.left + plotW / 2
          : pad.left + (i / (series.length - 1)) * plotW;
      const y =
        val == null
          ? null
          : pad.top + plotH - ((val - yMin) / (yMax - yMin)) * plotH;
      const band = getAqiBand(pt.us_aqi);
      return { pt, val, x, y, color: band?.color ?? "#3a8274", index: i };
    });

    const tickStep = Math.max(1, Math.floor(series.length / 5));
    const xTicks = coords.filter((_, idx) => idx === 0 || idx === series.length - 1 || idx % tickStep === 0);
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => ({
      value: Math.round(yMin + frac * (yMax - yMin)),
      y: pad.top + plotH - frac * plotH,
    }));

    return { coords, xTicks, yTicks, yMax };
  }, [series, metric, plotW, plotH, pad.left, pad.top]);

  const activePoint =
    selectedIndex != null && chartGeometry?.coords[selectedIndex]
      ? chartGeometry.coords[selectedIndex]
      : nowIndex >= 0 && chartGeometry?.coords[nowIndex]
        ? chartGeometry.coords[nowIndex]
        : null;

  const isUnavailable = !loading && (!trends || trends.sourceStatus === "unavailable" || series.length === 0);

  return (
    <section aria-label={t.eyebrow} className="mt-4 rounded-xl border border-[#e7ece8] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eff2ef] pb-4">
        <div>
          <div className="text-[9px] font-bold tracking-[1.28px] text-[#9aa8a1]">{t.eyebrow}</div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[17px] font-bold tracking-tight text-[#25312e]">
            {t.title}
          </h2>
          <p className="mt-1 text-[11px] text-[#7e8b85]">{t.subtitle}</p>
        </div>

        {trends && trends.sourceStatus !== "unavailable" && (
          <span className="text-[10px] font-semibold text-[#5b756b]">
            {trends.sourceStatus === "cached" ? t.cached : t.live}
          </span>
        )}
      </div>

      {/* Controls: Range toggle & Metric toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Time range" className="inline-flex rounded-lg bg-[#f3f6f4] p-1">
          {(
            [
              ["past24h", t.rangePast24],
              ["72h", t.range72],
              ["next48h", t.rangeNext48],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRange(key);
                setSelectedIndex(null);
              }}
              className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                range === key
                  ? "bg-white text-[#25312e] shadow-xs"
                  : "text-[#6e7d76] hover:text-[#25312e]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Pollutant metric" className="inline-flex rounded-lg bg-[#f3f6f4] p-1">
          {(
            [
              ["us_aqi", t.metricAqi],
              ["pm2_5", t.metricPm25],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                metric === key
                  ? "bg-white text-[#2a665a] shadow-xs"
                  : "text-[#6e7d76] hover:text-[#25312e]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-4 flex h-[210px] items-center justify-center rounded-lg border border-[#eff2ef] bg-[#fafbfa] text-[11px] text-[#7e8b87]">
          {t.loading}
        </div>
      ) : isUnavailable || !chartGeometry ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#f0ded6] bg-[#fff7f4] p-4 text-[11px] text-[#98634f]">
          <span>{t.unavailable}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[36px] rounded border border-[#e8d2c8] bg-white px-3 py-1 text-[10px] font-semibold text-[#94634f]"
          >
            {t.retry}
          </button>
        </div>
      ) : (
        <>
          {/* Min / Max / Avg */}
          {stats && (
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {[
                [t.min, stats.min],
                [t.avg, stats.avg],
                [t.max, stats.max],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-lg border border-[#edf1ed] bg-[#fafbfa] px-3 py-2.5">
                  <span className="block text-[9px] font-semibold text-[#84928b]">{label}</span>
                  <strong className="mt-0.5 block font-[family-name:var(--display)] text-[16px] font-bold tabular-nums text-[#202c2a]">
                    {metric === "us_aqi" ? Math.round(Number(val)) : Number(val).toFixed(1)}
                    <span className="ml-1 text-[10px] font-normal text-[#7e8b87]">
                      {metric === "us_aqi" ? "AQI" : "µg/m³"}
                    </span>
                  </strong>
                </div>
              ))}
            </div>
          )}

          {/* SVG Trend Chart */}
          <div className="mt-4 rounded-lg border border-[#edf1ed] bg-[#fcfdfc] p-2 sm:p-3">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`${t.title} (${metric === "us_aqi" ? t.metricAqi : t.metricPm25})`}
              className="h-auto w-full select-none overflow-visible"
            >
              {/* Horizontal gridlines + Y labels */}
              {chartGeometry.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#e9eeea"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                  <text
                    x={pad.left - 6}
                    y={tick.y + 3}
                    textAnchor="end"
                    fontSize={9}
                    fill="#8c9992"
                    className="tabular-nums"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {/* "Now" vertical marker */}
              {nowIndex >= 0 && chartGeometry.coords[nowIndex] && (
                <g>
                  <line
                    x1={chartGeometry.coords[nowIndex].x}
                    x2={chartGeometry.coords[nowIndex].x}
                    y1={pad.top}
                    y2={pad.top + plotH}
                    stroke="#286357"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  <rect
                    x={Math.min(width - pad.right - 34, Math.max(pad.left, chartGeometry.coords[nowIndex].x - 16))}
                    y={2}
                    width={32}
                    height={15}
                    rx={4}
                    fill="#286357"
                  />
                  <text
                    x={Math.min(width - pad.right - 18, Math.max(pad.left + 16, chartGeometry.coords[nowIndex].x))}
                    y={12}
                    textAnchor="middle"
                    fontSize={8}
                    fontWeight="bold"
                    fill="#ffffff"
                  >
                    {t.now}
                  </text>
                </g>
              )}

              {/* Line segments colored by each point's US AQI band */}
              {chartGeometry.coords.map((curr, idx) => {
                if (idx === 0) return null;
                const prev = chartGeometry.coords[idx - 1];
                if (prev.y == null || curr.y == null) return null;
                return (
                  <line
                    key={curr.pt.time}
                    x1={prev.x}
                    y1={prev.y}
                    x2={curr.x}
                    y2={curr.y}
                    stroke={curr.color}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Interactive points */}
              {chartGeometry.coords.map((pt) => {
                if (pt.y == null) return null;
                const isSelected = activePoint?.index === pt.index;
                return (
                  <g key={`dot-${pt.pt.time}`}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 4.5 : pt.index === nowIndex ? 3.5 : 2}
                      fill={pt.color}
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 1.5 : 0.8}
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={11}
                      fill="transparent"
                      className="cursor-pointer"
                      tabIndex={0}
                      role="button"
                      aria-label={`${formatDayAndHour(pt.pt.time)}: US AQI ${pt.pt.us_aqi ?? "—"}, PM2.5 ${pt.pt.pm2_5 ?? "—"}`}
                      onMouseEnter={() => setSelectedIndex(pt.index)}
                      onFocus={() => setSelectedIndex(pt.index)}
                      onClick={() => setSelectedIndex(pt.index)}
                    />
                  </g>
                );
              })}

              {/* X-axis labels */}
              {chartGeometry.xTicks.map((tick) => (
                <text
                  key={`x-${tick.pt.time}`}
                  x={tick.x}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize={8.5}
                  fill="#8c9992"
                >
                  {formatHourShort(tick.pt.time)}
                </text>
              ))}
            </svg>

            {/* Point readout bar */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#eff2ef] pt-2 text-[10px] text-[#5b6b64]">
              {activePoint ? (
                <>
                  <span className="font-semibold text-[#25312e]">{formatDayAndHour(activePoint.pt.time)}</span>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span>
                      US AQI:{" "}
                      <strong style={{ color: activePoint.color }}>
                        {activePoint.pt.us_aqi != null ? Math.round(activePoint.pt.us_aqi) : "—"}
                      </strong>{" "}
                      {getAqiBand(activePoint.pt.us_aqi)?.label[language]
                        ? `(${getAqiBand(activePoint.pt.us_aqi)?.label[language]})`
                        : ""}
                    </span>
                    <span>
                      PM₂.₅:{" "}
                      <strong className="text-[#202c2a]">
                        {activePoint.pt.pm2_5 != null ? `${activePoint.pt.pm2_5.toFixed(1)} µg/m³` : "—"}
                      </strong>
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-[#89958f]">{t.inspectPrompt}</span>
              )}
            </div>
          </div>
        </>
      )}

      {/* Deterministic insight tied to Smog Budget */}
      <div className="mt-4 rounded-lg border border-[#dce8e1] bg-[#f4f8f5] p-3.5">
        <strong className="block font-[family-name:var(--display)] text-[12px] text-[#286357]">
          ✳ {t.insightTitle}
        </strong>
        {!insight ? (
          <p className="mt-1 text-[10px] text-[#6d7e75]">{t.insightUnavailable}</p>
        ) : (
          <p className="mt-1 text-[11px] leading-relaxed text-[#43534c]">
            {language === "hi" ? (
              <>
                अगले 24 घंटों में सबसे साफ़ 2 घंटे की अवधि <strong>{insight.startLabel}–{insight.endLabel}</strong>{" "}
                अनुमानित है (औसत US AQI{" "}
                <strong className="tabular-nums">{insight.avgAqi ?? "—"}</strong>, PM₂.₅{" "}
                <strong className="tabular-nums">{insight.avgPm25} µg/m³</strong>)।{" "}
                <span className="text-[#286357]">
                  {t.budgetTiePrefix} उस समय 1 घंटा बाहर बिताने पर{" "}
                  <strong className="tabular-nums">{insight.windowBudgetPct}%</strong> {t.budgetReferenceLabel} खर्च होगा
                  {insight.currentBudgetPct != null && !insight.alreadyOptimal
                    ? ` (अभी के लगभग ${insight.currentBudgetPct}% की तुलना में)।`
                    : " (अभी भी हवा तुलनात्मक रूप से बेहतर स्तर के पास है)।"}
                </span>
              </>
            ) : (
              <>
                Cleanest projected 2-hour window: <strong>{insight.startLabel}–{insight.endLabel}</strong> (avg US AQI{" "}
                <strong className="tabular-nums">{insight.avgAqi ?? "—"}</strong>, PM₂.₅{" "}
                <strong className="tabular-nums">{insight.avgPm25} µg/m³</strong>).{" "}
                <span className="text-[#286357]">
                  {t.budgetTiePrefix} 1 outdoor hour then uses about{" "}
                  <strong className="tabular-nums">{insight.windowBudgetPct}%</strong> {t.budgetReferenceLabel}
                  {insight.currentBudgetPct != null && !insight.alreadyOptimal
                    ? ` compared to ~${insight.currentBudgetPct}% right now.`
                    : " (current conditions are already close to today's cleanest window)."}
                </span>
              </>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
