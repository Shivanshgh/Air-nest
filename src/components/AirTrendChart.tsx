"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import { getAqiBand } from "@/lib/aq-bands";
import type { AirTrendData, AirTrendPoint, Language, SmogBudget } from "@/lib/types";

type RangeMode = "72h" | "past24h" | "next48h";
type MetricMode = "us_aqi" | "pm2_5";

const copy = {
  en: {
    eyebrow: "Hourly air quality trends",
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
    rateLimited: "Open-Meteo temporarily rate-limited hourly trend requests. Please retry shortly.",
    retry: "Retry",
    insightTitle: "Best outdoor window in the next 24h",
    insightUnavailable: "Not enough upcoming hourly data to calculate a clean outdoor window.",
    live: "Live (server)",
    liveDirect: "Live (direct)",
    cached: "Live (server)",
    stale: "Stale",
    budgetTiePrefix: "Smog Budget context:",
    budgetReferenceLabel: "of your 100 µg·h/m³ daily reference",
    inspectPrompt: "Hover or tap a point on the chart to inspect hourly values.",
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
    rateLimited: "Open-Meteo ने प्रति घंटे के रुझान अनुरोध अस्थायी रूप से सीमित किए हैं। कुछ क्षण बाद पुनः प्रयास करें।",
    retry: "पुनः प्रयास",
    insightTitle: "अगले 24 घंटों में बाहर जाने का सबसे बेहतर समय",
    insightUnavailable: "अगले साफ़ समय की गणना के लिए पर्याप्त प्रति घंटे डेटा उपलब्ध नहीं है।",
    live: "लाइव (सर्वर)",
    liveDirect: "लाइव (डायरेक्ट)",
    cached: "लाइव (सर्वर)",
    stale: "पुराना डेटा",
    budgetTiePrefix: "स्मॉग बजट संदर्भ:",
    budgetReferenceLabel: "आपके 100 µg·h/m³ दैनिक संदर्भ का",
    inspectPrompt: "किसी भी घंटे का विवरण देखने के लिए चार्ट बिंदु पर टैप या होवर करें।",
  },
};

function formatHourShort(isoLocal: string): string {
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
  compact = false,
}: {
  trends: AirTrendData | null;
  loading: boolean;
  onRetry: () => void;
  currentPm25: number | null;
  smogBudget: SmogBudget | null;
  language: Language;
  compact?: boolean;
}) {
  const t = copy[language];
  const [range, setRange] = useState<RangeMode>(compact ? "next48h" : "72h");
  const [metric, setMetric] = useState<MetricMode>("us_aqi");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const series: AirTrendPoint[] = useMemo(() => {
    if (!trends) return [];
    if (range === "past24h") return trends.past24h;
    if (range === "next48h") return compact ? trends.next48h.slice(0, 24) : trends.next48h;
    return trends.points;
  }, [trends, range, compact]);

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

  const width = 680;
  const height = compact ? 155 : 210;
  const pad = { top: 20, right: 16, bottom: 26, left: 38 };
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
      return { pt, val, x, y, color: band?.color ?? "#1f4d3f", index: i };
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
    <section aria-label={t.eyebrow} className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ee] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#527d6e]">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            {t.eyebrow}
          </div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[17px] font-bold tracking-tight text-[#1a2421] sm:text-[18px]">
            {t.title}
          </h2>
          {!compact && <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>}
        </div>

        {trends && trends.sourceStatus !== "unavailable" && (
          <span className="text-[11px] font-semibold text-[#527d6e]">
            {trends.sourceStatus === "live (direct)"
              ? t.liveDirect
              : trends.sourceStatus === "stale"
                ? t.stale
                : trends.sourceStatus === "cached"
                  ? t.cached
                  : t.live}
          </span>
        )}
      </div>

      {/* Controls: Range toggle & Metric toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
        <div role="group" aria-label="Time range" className="inline-flex rounded-xl bg-[#f1f4f1] p-1">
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
              className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                range === key
                  ? "bg-white text-[#1a2421] shadow-2xs"
                  : "text-[#64746e] hover:text-[#1a2421]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Pollutant metric" className="inline-flex rounded-xl bg-[#f1f4f1] p-1">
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
              className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                metric === key
                  ? "bg-white text-[#1f4d3f] shadow-2xs"
                  : "text-[#64746e] hover:text-[#1a2421]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3" aria-busy="true">
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-[#f1f4f1]" />
            ))}
          </div>
          <div className="h-[190px] animate-pulse rounded-xl bg-[#f1f4f1]" />
        </div>
      ) : isUnavailable || !chartGeometry ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#f0d9cf] bg-[#fdf6f3] p-4 text-[12px] text-[#8d4935]">
          <span>{trends?.reason === "rate_limited" ? t.rateLimited : t.unavailable}</span>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e8cdc1] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#8d4935]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.retry}
          </button>
        </div>
      ) : (
        <>
          {!compact && stats && (
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {[
                [t.min, stats.min],
                [t.avg, stats.avg],
                [t.max, stats.max],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-xl border border-[#eaece9] bg-[#fafbfa] px-3.5 py-2.5">
                  <span className="block text-[11px] font-medium text-[#64746e]">{label}</span>
                  <strong className="mt-0.5 block font-[family-name:var(--display)] text-[18px] font-bold tabular-nums text-[#1a2421]">
                    {metric === "us_aqi" ? Math.round(Number(val)) : Number(val).toFixed(1)}
                    <span className="ml-1 text-[11px] font-normal text-[#73827c]">
                      {metric === "us_aqi" ? "AQI" : "µg/m³"}
                    </span>
                  </strong>
                </div>
              ))}
            </div>
          )}

          {/* SVG Trend Chart */}
          <div className="mt-4 rounded-xl border border-[#eaece9] bg-[#fcfdfc] p-2.5 sm:p-3.5">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`${t.title} (${metric === "us_aqi" ? t.metricAqi : t.metricPm25})`}
              className="h-auto w-full select-none overflow-visible"
            >
              {chartGeometry.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#e7ece8"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                  <text
                    x={pad.left - 8}
                    y={tick.y + 3}
                    textAnchor="end"
                    fontSize={9.5}
                    fill="#7c8a84"
                    className="tabular-nums"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {nowIndex >= 0 && chartGeometry.coords[nowIndex] && (
                <g>
                  <line
                    x1={chartGeometry.coords[nowIndex].x}
                    x2={chartGeometry.coords[nowIndex].x}
                    y1={pad.top}
                    y2={pad.top + plotH}
                    stroke="#1f4d3f"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  <rect
                    x={Math.min(width - pad.right - 34, Math.max(pad.left, chartGeometry.coords[nowIndex].x - 16))}
                    y={2}
                    width={32}
                    height={15}
                    rx={4}
                    fill="#1f4d3f"
                  />
                  <text
                    x={Math.min(width - pad.right - 18, Math.max(pad.left + 16, chartGeometry.coords[nowIndex].x))}
                    y={12}
                    textAnchor="middle"
                    fontSize={8.5}
                    fontWeight="bold"
                    fill="#ffffff"
                  >
                    {t.now}
                  </text>
                </g>
              )}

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
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                );
              })}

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

              {chartGeometry.xTicks.map((tick) => (
                <text
                  key={`x-${tick.pt.time}`}
                  x={tick.x}
                  y={height - 5}
                  textAnchor="middle"
                  fontSize={9}
                  fill="#7c8a84"
                >
                  {formatHourShort(tick.pt.time)}
                </text>
              ))}
            </svg>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf2ee] pt-2.5 text-[11px] text-[#52625c]">
              {activePoint ? (
                <>
                  <span className="font-semibold text-[#1a2421] tabular-nums">
                    {formatDayAndHour(activePoint.pt.time)}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span>
                      US AQI{" "}
                      <strong style={{ color: activePoint.color }}>
                        {activePoint.pt.us_aqi != null ? Math.round(activePoint.pt.us_aqi) : "—"}
                      </strong>
                      {getAqiBand(activePoint.pt.us_aqi)?.label[language]
                        ? ` · ${getAqiBand(activePoint.pt.us_aqi)?.label[language]}`
                        : ""}
                    </span>
                    <span>
                      PM₂.₅{" "}
                      <strong className="text-[#1a2421]">
                        {activePoint.pt.pm2_5 != null ? `${activePoint.pt.pm2_5.toFixed(1)} µg/m³` : "—"}
                      </strong>
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-[#73827c]">{t.inspectPrompt}</span>
              )}
            </div>
          </div>
        </>
      )}

      {!compact && (
        <div className="mt-4 rounded-xl border border-[#d6e3dc] bg-[#f4f8f5] p-4">
          <strong className="flex items-center gap-1.5 font-[family-name:var(--display)] text-[13px] text-[#1f4d3f]">
            <Sparkles className="h-4 w-4 text-[#527d6e]" aria-hidden="true" />
            {t.insightTitle}
          </strong>
          {!insight ? (
            <p className="mt-1 text-[12px] text-[#64746e]">{t.insightUnavailable}</p>
          ) : (
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#3d4d47]">
              {language === "hi" ? (
                <>
                  अगले 24 घंटों में सबसे साफ़ 2 घंटे की अवधि{" "}
                  <strong className="tabular-nums">{insight.startLabel}–{insight.endLabel}</strong> अनुमानित है
                  (औसत US AQI <strong className="tabular-nums">{insight.avgAqi ?? "—"}</strong>, PM₂.₅{" "}
                  <strong className="tabular-nums">{insight.avgPm25} µg/m³</strong>)।{" "}
                  <span className="text-[#1f4d3f]">
                    {t.budgetTiePrefix} उस समय 1 घंटा बाहर बिताने पर{" "}
                    <strong className="tabular-nums">{insight.windowBudgetPct}%</strong> {t.budgetReferenceLabel}{" "}
                    खर्च होगा
                    {insight.currentBudgetPct != null && !insight.alreadyOptimal
                      ? ` (अभी के लगभग ${insight.currentBudgetPct}% की तुलना में)।`
                      : " (अभी भी हवा तुलनात्मक रूप से बेहतर स्तर के पास है)।"}
                  </span>
                </>
              ) : (
                <>
                  Cleanest projected 2-hour window:{" "}
                  <strong className="tabular-nums">{insight.startLabel}–{insight.endLabel}</strong> (avg US AQI{" "}
                  <strong className="tabular-nums">{insight.avgAqi ?? "—"}</strong>, PM₂.₅{" "}
                  <strong className="tabular-nums">{insight.avgPm25} µg/m³</strong>).{" "}
                  <span className="text-[#1f4d3f]">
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
      )}
    </section>
  );
}
