"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudOff,
  Droplets,
  Gauge,
  HelpCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Wind,
} from "lucide-react";
import { getAqiBand } from "@/lib/aq-bands";
import type {
  ActionRecommendation,
  AirQualityData,
  AirTrendData,
  DailyPlan,
  HouseholdProfile,
  Language,
  SmogBudget,
  UnavailableReason,
} from "@/lib/types";
import { PlanVoiceButton } from "@/components/PlanVoiceButton";

const copy = {
  en: {
    today: "Today",
    live: "Live (server)",
    liveDirect: "Live (direct)",
    cached: "Live (server)",
    stale: "Stale",
    staleNotice: "Live refresh failed, so an earlier Open-Meteo reading is shown.",
    staleAgePrefix: "Cached",
    staleJustNow: "just now",
    staleMinutesAgo: "m ago",
    staleHoursAgo: "h ago",
    unavailable: "Unavailable",
    loading: "Updating air quality…",
    updated: "Updated",
    noTimestamp: "Awaiting observation time",
    refresh: "Refresh",
    retry: "Retry",
    offline: "Showing your last cached daily plan for offline continuity.",
    noData: "Live Open-Meteo readings are unavailable right now.",
    planUnavailable: "Daily plan could not be refreshed right now.",
    planUnavailableSub: "Air quality readings above are unaffected. Retry loading your personalized plan.",
    based: "AirNest never invents pollution numbers when upstream data cannot be reached.",
    reasons: {
      rate_limited: "Open-Meteo temporarily rate-limited requests from this connection. Please retry in a moment.",
      timeout: "Open-Meteo took too long to respond (timed out after 10 seconds).",
      network: "Could not reach Open-Meteo over the network. Check your connection and retry.",
      bad_response: "Open-Meteo returned an unexpected or incomplete response for this location.",
      invalid_coordinates: "Selected coordinates are invalid. Choose a valid city or use your current location.",
    } as Record<UnavailableReason, string>,
    alertBanner: "Outdoor US AQI exceeds your threshold",
    aqiCenterpieceLabel: "Current US AQI",
    scaleNote: "US EPA AQI scale (0–500)",
    pm25: "PM₂.₅",
    pm10: "PM₁₀",
    temp: "Temperature",
    humidity: "Humidity",
    wind: "Wind",
    smogBudget: "Daily Smog Budget",
    budgetRemaining: "room remaining vs 100 µg·h/m³ scale",
    budgetUnavailable: "PM₂.₅ unavailable; planning meter cannot be calculated.",
    budgetBaseline: "Starting outdoor baseline",
    budgetAfter: "After completed actions",
    howItWorks: "How this meter works",
    explainItems: [
      "Compares modeled 1-hour outdoor burden (current PM₂.₅ × 1h) against a 100 µg·h/m³ reference scale.",
      "Completing unique plan actions subtracts their documented modeled exposure savings.",
      "Planning indicator only — not a medical safety threshold or personal dose measurement.",
    ],
    trendPreview: "Next hours outlook",
    trendSub: "Projected outdoor PM₂.₅ & US AQI trajectory",
    openAirQuality: "Open Air Quality & Map",
    forecastUnavailable: "Hourly forecast is unavailable from Open-Meteo right now.",
    priorityTitle: "Recommended next step",
    highPriority: "Priority",
    routineStep: "Scheduled",
    planProgress: "Daily plan progress",
    markDone: "Mark done",
    completed: "Completed",
    openDailyPlan: "Open Daily Plan",
    noActions: "Your personalized daily plan will appear once air-quality data loads.",
    healthNote: "View household health guidance & masks",
    explanations: {
      good: "Outdoor air is clean with minimal particulate burden. Normal outdoor activities and natural ventilation are well suited right now.",
      moderate: "Air quality is acceptable, though unusually sensitive individuals should watch roadside or rush-hour dust.",
      sensitive: "Elevated fine particles may affect children, older adults, and anyone with asthma or heart/lung conditions.",
      unhealthy: "Particulate pollution is unhealthy. Shift vigorous outdoor exercise indoors, keep windows closed, and run filtration if available.",
      very_unhealthy: "Air quality is very unhealthy. Minimize outdoor time, wear a snug N95/KF94 outdoors, and focus on cleaner indoor air.",
      hazardous: "Hazardous particulate conditions. Stay strictly indoors, keep windows sealed safely, and use continuous HEPA filtration.",
      unavailable: "Current US AQI is unavailable from Open-Meteo. Refresh shortly to view live local conditions.",
    },
  },
  hi: {
    today: "आज",
    live: "लाइव (सर्वर)",
    liveDirect: "लाइव (डायरेक्ट)",
    cached: "लाइव (सर्वर)",
    stale: "पुराना डेटा",
    staleNotice: "लाइव रीफ्रेश विफल रहा, इसलिए पिछला सहेजा गया Open-Meteo माप दिखाया जा रहा है।",
    staleAgePrefix: "सहेजा गया:",
    staleJustNow: "अभी",
    staleMinutesAgo: "मि. पहले",
    staleHoursAgo: "घं. पहले",
    unavailable: "अनुपलब्ध",
    loading: "वायु गुणवत्ता अपडेट हो रही है…",
    updated: "अपडेट",
    noTimestamp: "माप समय उपलब्ध नहीं",
    refresh: "रीफ्रेश",
    retry: "पुनः प्रयास करें",
    offline: "ऑफ़लाइन उपयोग के लिए आपकी पिछली सहेजी गई योजना दिखाई जा रही है।",
    noData: "अभी Open-Meteo से लाइव माप उपलब्ध नहीं हैं।",
    planUnavailable: "अभी दैनिक योजना रीफ्रेश नहीं हो सकी।",
    planUnavailableSub: "ऊपर दिए गए वायु गुणवत्ता माप प्रभावित नहीं हैं। अपनी व्यक्तिगत योजना पुनः लोड करें।",
    based: "डेटा उपलब्ध न होने पर AirNest कभी भी काल्पनिक प्रदूषण संख्या नहीं दिखाता।",
    reasons: {
      rate_limited: "Open-Meteo ने अभी अनुरोध सीमित कर दिए हैं। कृपया कुछ क्षण बाद पुनः प्रयास करें।",
      timeout: "Open-Meteo से उत्तर मिलने में बहुत समय लगा (10 सेकंड में टाइमआउट)।",
      network: "नेटवर्क के कारण Open-Meteo से संपर्क नहीं हो सका। कनेक्शन जाँचकर पुनः प्रयास करें।",
      bad_response: "Open-Meteo से इस स्थान के लिए अधूरा या अमान्य उत्तर मिला।",
      invalid_coordinates: "चुने गए निर्देशांक अमान्य हैं। कृपया सही शहर चुनें या अपनी लोकेशन उपयोग करें।",
    } as Record<UnavailableReason, string>,
    alertBanner: "बाहरी US AQI आपकी तय सीमा से अधिक है",
    aqiCenterpieceLabel: "वर्तमान US AQI",
    scaleNote: "US EPA AQI पैमाना (0–500)",
    pm25: "PM₂.₅",
    pm10: "PM₁₀",
    temp: "तापमान",
    humidity: "नमी",
    wind: "हवा",
    smogBudget: "दैनिक स्मॉग बजट",
    budgetRemaining: "100 µg·h/m³ संदर्भ पैमाने में शेष स्थान",
    budgetUnavailable: "PM₂.₅ अनुपलब्ध है; योजना मीटर की गणना नहीं हो सकी।",
    budgetBaseline: "शुरुआती बाहरी भार",
    budgetAfter: "कदमों के बाद अनुमान",
    howItWorks: "यह मीटर कैसे काम करता है",
    explainItems: [
      "वर्तमान बाहरी PM₂.₅ × 1 घंटे के मॉडल किए गए संपर्क की तुलना 100 µg·h/m³ संदर्भ पैमाने से करता है।",
      "योजना के अद्वितीय कदम पूरे करने पर उनकी अनुमानित बचत घटती है।",
      "यह केवल योजना संकेतक है — चिकित्सा सीमा या व्यक्तिगत माप नहीं।",
    ],
    trendPreview: "आने वाले घंटों का अनुमान",
    trendSub: "अनुमानित बाहरी PM₂.₅ और US AQI रुझान",
    openAirQuality: "वायु गुणवत्ता व मानचित्र खोलें",
    forecastUnavailable: "अभी Open-Meteo से प्रति घंटे का पूर्वानुमान उपलब्ध नहीं है।",
    priorityTitle: "अगला प्रमुख कदम",
    highPriority: "प्राथमिक",
    routineStep: "नियमित",
    planProgress: "दैनिक योजना प्रगति",
    markDone: "पूरा करें",
    completed: "पूरा हुआ",
    openDailyPlan: "दैनिक योजना खोलें",
    noActions: "वायु गुणवत्ता डेटा लोड होने पर आपकी व्यक्तिगत योजना यहाँ दिखेगी।",
    healthNote: "परिवार के लिए स्वास्थ्य मार्गदर्शन व मास्क देखें",
    explanations: {
      good: "बाहर की हवा साफ़ है। सामान्य बाहरी गतिविधियाँ और प्राकृतिक वेंटिलेशन अभी उपयुक्त हैं।",
      moderate: "हवा संतोषजनक है, हालांकि संवेदनशील लोग व्यस्त सड़कों के पास धूल से बचें।",
      sensitive: "बढ़े हुए सूक्ष्म कण बच्चों, वरिष्ठ नागरिकों और अस्थमा या सांस से प्रभावित लोगों को असर कर सकते हैं।",
      unhealthy: "हवा अस्वस्थ है। कठिन बाहरी व्यायाम अंदर करें, खिड़कियाँ बंद रखें और उपलब्ध होने पर एयर प्यूरीफायर चलाएँ।",
      very_unhealthy: "हवा बहुत अस्वस्थ है। बाहर निकलना सीमित करें, बाहर अच्छी फिट वाला N95/KF94 मास्क पहनें और कमरे की हवा साफ़ रखें।",
      hazardous: "गंभीर प्रदूषण स्तर। पूरी तरह घर के भीतर रहें, खिड़कियाँ सुरक्षित रूप से बंद रखें और लगातार HEPA फ़िल्टरेशन चलाएँ।",
      unavailable: "अभी Open-Meteo से US AQI उपलब्ध नहीं है। लाइव स्थिति देखने के लिए कुछ देर में रीफ्रेश करें।",
    },
  },
};

export function TodayOverview({
  profile,
  aq,
  plan,
  trends,
  smogBudget,
  loading,
  error,
  planError = false,
  offline,
  aqiAlertThreshold,
  clientNow,
  onRefresh,
  onRetryPlan,
  onCompleteAction,
  onNavigate,
}: {
  profile: HouseholdProfile;
  aq: AirQualityData | null;
  plan: DailyPlan | null;
  trends: AirTrendData | null;
  smogBudget: SmogBudget | null;
  loading: boolean;
  error: boolean;
  planError?: boolean;
  offline: boolean;
  aqiAlertThreshold: number;
  clientNow: Date | null;
  onRefresh: () => void;
  onRetryPlan?: () => void;
  onCompleteAction: (action: ActionRecommendation) => void;
  onNavigate: (view: "air_quality" | "plan" | "impact" | "settings") => void;
}) {
  const lang: Language = profile.language;
  const t = copy[lang];
  const [budgetInfoOpen, setBudgetInfoOpen] = useState(false);

  const actions = plan?.routine ?? [];
  const completedCount = actions.filter((a) => a.completed).length;
  const primary = actions.find((a) => !a.completed && a.primary) ?? actions.find((a) => !a.completed) ?? actions[0] ?? null;

  const band = getAqiBand(aq?.aqi ?? null);
  const aqiValue = aq?.aqi != null && Number.isFinite(aq.aqi) ? Math.round(aq.aqi) : null;
  const remaining = smogBudget?.remainingPercent ?? null;

  // Gauge SVG math (240 degree arc)
  const gaugeRadius = 74;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const arcFraction = 240 / 360;
  const arcLength = gaugeCircumference * arcFraction;
  const normalizedAqi = aqiValue != null ? Math.min(1, Math.max(0.04, aqiValue / 300)) : 0;
  const filledLength = arcLength * normalizedAqi;

  const shortTime = (value: string | null | undefined) => {
    if (!value) return "—";
    if (value.includes("T") && value.length >= 16) return value.slice(11, 16);
    if (!clientNow) return "—";
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  };

  const greetingText =
    lang === "en"
      ? clientNow
        ? `Good ${clientNow.getHours() < 12 ? "morning" : clientNow.getHours() < 18 ? "afternoon" : "evening"}, ${profile.name.split(" ")[0]}`
        : `Hello, ${profile.name.split(" ")[0]}`
      : `नमस्ते, ${profile.name.split(" ")[0]}`;

  const dateLine = clientNow
    ? new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(clientNow)
    : t.today;

  const bandExplanation = band ? t.explanations[band.id] : t.explanations.unavailable;

  // Compact sparkline from next 18 hours of trends
  const sparkPoints = (trends?.next48h ?? []).slice(0, 18);
  const sparkCoords = (() => {
    const valid = sparkPoints
      .map((p) => p.us_aqi ?? p.pm2_5)
      .filter((v): v is number => v != null && Number.isFinite(v));
    if (valid.length < 2) return null;
    const maxV = Math.max(50, ...valid) * 1.1;
    const w = 260;
    const h = 58;
    const pts = sparkPoints.map((p, i) => {
      const val = p.us_aqi ?? p.pm2_5 ?? 0;
      const x = (i / Math.max(1, sparkPoints.length - 1)) * w;
      const y = h - 6 - (val / maxV) * (h - 14);
      return { x, y, color: getAqiBand(p.us_aqi)?.color ?? "#1f4d3f", time: p.time, pm2_5: p.pm2_5, us_aqi: p.us_aqi };
    });
    return { w, h, pts };
  })();

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium text-[#527d6e]">{dateLine}</p>
          <h1 className="mt-1 font-[family-name:var(--display)] text-[26px] font-bold tracking-tight text-[#1a2421] sm:text-[32px]">
            {greetingText}
          </h1>
          <p className="mt-1 text-[13px] text-[#64746e]">
            {profile.city}
            <span aria-hidden="true"> · </span>
            {aq?.observedAt ? `${t.updated} ${shortTime(aq.observedAt)}` : t.noTimestamp}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#dbe4dd] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#1f4d3f] shadow-2xs transition-colors hover:bg-[#f2f6f3] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          {loading ? t.loading : t.refresh}
        </button>
      </div>

      {/* Status Notices */}
      {!loading && (error || aq?.sourceStatus === "unavailable") && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f0d9cf] bg-[#fdf6f3] p-4 text-[13px] text-[#8d4935]"
        >
          <div className="flex items-start gap-3">
            <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <strong className="font-semibold">{t.noData}</strong>
              <p className="mt-0.5 text-[12px] text-[#9b604e]">
                {aq?.reason ? t.reasons[aq.reason] : t.based}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[38px] rounded-xl border border-[#e7c7b9] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#8d4935] hover:bg-[#fcf0eb]"
          >
            {t.retry}
          </button>
        </div>
      )}

      {!loading && aq?.sourceStatus === "stale" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7dfc8] bg-[#faf7ee] px-4 py-3 text-[12px] text-[#786538]">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t.staleNotice}
              {(() => {
                if (aq.cachedAt && clientNow) {
                  const mins = Math.max(0, Math.round((clientNow.getTime() - aq.cachedAt) / 60000));
                  const ageText =
                    mins < 1
                      ? t.staleJustNow
                      : mins < 60
                        ? `${mins}${t.staleMinutesAgo}`
                        : `${Math.round(mins / 60)}${t.staleHoursAgo}`;
                  return ` (${t.staleAgePrefix} ${ageText})`;
                }
                return aq.observedAt ? ` (${t.updated} ${shortTime(aq.observedAt)})` : "";
              })()}
            </span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[34px] rounded-lg border border-[#dfd2ae] bg-white px-3 py-1 text-[11px] font-semibold text-[#786538] hover:bg-[#f6efd9]"
          >
            {t.retry}
          </button>
        </div>
      )}

      {offline && plan && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#e7dfc8] bg-[#faf7ee] px-4 py-3 text-[12px] text-[#786538]">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.offline}</span>
        </div>
      )}

      {aqiValue != null && aqiValue > aqiAlertThreshold && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#f0d9cf] bg-[#fdf6f3] px-4 py-3.5 text-[13px] text-[#8d4935]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <strong className="font-semibold">
              {t.alertBanner} ({aqiAlertThreshold} AQI)
            </strong>
            <p className="mt-0.5 text-[12px] tabular-nums">
              {aqiValue} US AQI · {band?.label[lang]}
            </p>
          </div>
        </div>
      )}

      {/* AQI Centerpiece Hero */}
      <section className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
        {loading && !aq ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true">
            <div className="h-44 animate-pulse rounded-xl bg-[#f1f4f1] lg:col-span-5" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-[#f1f4f1]" />
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Circular Gauge + Plain Explanation */}
            <div className="flex flex-col items-center gap-5 sm:flex-row lg:col-span-6">
              <div className="relative flex h-[178px] w-[178px] shrink-0 items-center justify-center">
                <svg viewBox="0 0 180 180" className="h-full w-full" role="img" aria-label={`US AQI ${aqiValue ?? "Unavailable"}`}>
                  <g transform="rotate(150 90 90)">
                    <circle
                      cx={90}
                      cy={90}
                      r={gaugeRadius}
                      fill="none"
                      stroke="#edf2ee"
                      strokeWidth={12}
                      strokeLinecap="round"
                      strokeDasharray={`${arcLength} ${gaugeCircumference}`}
                    />
                    {aqiValue != null && (
                      <circle
                        cx={90}
                        cy={90}
                        r={gaugeRadius}
                        fill="none"
                        stroke={band?.color ?? "#1f4d3f"}
                        strokeWidth={12}
                        strokeLinecap="round"
                        strokeDasharray={`${filledLength} ${gaugeCircumference}`}
                      />
                    )}
                  </g>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
                  <span className="text-[11px] font-medium text-[#64746e]">{t.aqiCenterpieceLabel}</span>
                  <strong className="font-[family-name:var(--display)] text-[44px] leading-none font-extrabold tracking-tight tabular-nums text-[#1a2421]">
                    {aqiValue ?? "—"}
                  </strong>
                  <span
                    className="mt-1.5 text-[12px] font-semibold"
                    style={{ color: band?.color ?? "#64746e" }}
                  >
                    {band ? band.label[lang] : t.unavailable}
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-[#64746e] sm:justify-start">
                  <span>
                    {aq?.sourceStatus === "live"
                      ? t.live
                      : aq?.sourceStatus === "live (direct)"
                        ? t.liveDirect
                        : aq?.sourceStatus === "cached"
                          ? t.cached
                          : aq?.sourceStatus === "stale"
                            ? t.stale
                            : t.unavailable}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t.scaleNote}</span>
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-[#33433d]">{bandExplanation}</p>
                <button
                  type="button"
                  onClick={() => onNavigate("air_quality")}
                  className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1f4d3f] hover:underline"
                >
                  {t.healthNote}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Live Environmental Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-6">
              {[
                {
                  label: t.pm25,
                  value: aq?.pm2_5 != null ? aq.pm2_5.toFixed(1) : "—",
                  unit: aq?.pm2_5 != null ? "µg/m³" : "",
                  icon: <Wind className="h-4 w-4 text-[#1f4d3f]" aria-hidden="true" />,
                },
                {
                  label: t.pm10,
                  value: aq?.pm10 != null ? aq.pm10.toFixed(1) : "—",
                  unit: aq?.pm10 != null ? "µg/m³" : "",
                  icon: <Gauge className="h-4 w-4 text-[#527d6e]" aria-hidden="true" />,
                },
                {
                  label: t.temp,
                  value: aq?.temperatureC != null ? `${Math.round(aq.temperatureC)}°` : "—",
                  unit: aq?.temperatureC != null ? "C" : "",
                  icon: <Thermometer className="h-4 w-4 text-[#3b7ca6]" aria-hidden="true" />,
                },
                {
                  label: t.humidity,
                  value: aq?.humidityPercent != null ? `${Math.round(aq.humidityPercent)}%` : "—",
                  unit: aq?.humidityPercent != null ? "RH" : "",
                  icon: <Droplets className="h-4 w-4 text-[#3b7ca6]" aria-hidden="true" />,
                },
                {
                  label: t.wind,
                  value: aq?.windSpeedKmh != null ? aq.windSpeedKmh.toFixed(0) : "—",
                  unit: aq?.windSpeedKmh != null ? "km/h" : "",
                  icon: <Wind className="h-4 w-4 text-[#3b7ca6]" aria-hidden="true" />,
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="flex flex-col justify-between rounded-xl border border-[#eaece9] bg-[#f8faf8] p-3.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#64746e]">
                    <span>{m.label}</span>
                    {m.icon}
                  </div>
                  <div className="mt-2 font-[family-name:var(--display)] text-[22px] font-bold tracking-tight tabular-nums text-[#1a2421]">
                    {m.value}
                    {m.unit && <span className="ml-1 text-[11px] font-medium text-[#64746e]">{m.unit}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Mid 2-Column Row: Smog Budget + Hourly Trend Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Smog Budget Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#eff5f1] text-[#1f4d3f]">
                  <Gauge className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="font-[family-name:var(--display)] text-[16px] font-bold text-[#1a2421]">
                  {t.smogBudget}
                </h2>
              </div>
              <button
                type="button"
                aria-expanded={budgetInfoOpen}
                onClick={() => setBudgetInfoOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#527d6e] hover:bg-[#f2f6f3]"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {t.howItWorks}
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${budgetInfoOpen ? "rotate-180" : ""}`} />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-5">
              <div className="shrink-0">
                <div className="font-[family-name:var(--display)] text-[36px] font-extrabold leading-none tracking-tight tabular-nums text-[#1a2421]">
                  {remaining != null ? `${remaining}%` : "—"}
                </div>
                <p className="mt-1 text-[11px] text-[#64746e]">{t.budgetRemaining}</p>
              </div>
              <div className="flex-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#edf2ee]">
                  <div
                    className="h-full rounded-full bg-[#1f4d3f] transition-all duration-300"
                    style={{ width: `${remaining ?? 0}%` }}
                  />
                </div>
                {smogBudget?.baselineExposure != null ? (
                  <p className="mt-2.5 text-[12px] text-[#465750] tabular-nums">
                    {t.budgetBaseline}: <strong>{smogBudget.baselineExposure} µg·h/m³</strong>
                    {smogBudget.estimatedExposureAfterActions != null &&
                      smogBudget.estimatedExposureAfterActions !== smogBudget.baselineExposure && (
                        <>
                          {" "}
                          · {t.budgetAfter}:{" "}
                          <strong className="text-[#1f4d3f]">
                            {smogBudget.estimatedExposureAfterActions} µg·h/m³
                          </strong>
                        </>
                      )}
                  </p>
                ) : (
                  <p className="mt-2.5 text-[12px] text-[#64746e]">{t.budgetUnavailable}</p>
                )}
              </div>
            </div>

            {budgetInfoOpen && (
              <div className="mt-4 rounded-xl border border-[#e4eae5] bg-[#f7f9f7] p-3.5 text-[12px] leading-relaxed text-[#465750]">
                <ul className="list-disc space-y-1 pl-4">
                  {t.explainItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#edf2ee] pt-3 text-[11px] text-[#64746e] tabular-nums">
            <span>100 µg·h/m³ reference</span>
            <span>
              {completedCount}/{actions.length || 0} logged
            </span>
          </div>
        </section>

        {/* Compact Hourly Trend + Forecast Preview */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-[family-name:var(--display)] text-[16px] font-bold text-[#1a2421]">
                  {t.trendPreview}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#64746e]">{t.trendSub}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("air_quality")}
                className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-[#1f4d3f] hover:underline"
              >
                {t.openAirQuality}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {sparkCoords ? (
              <div className="mt-3 rounded-xl border border-[#eaece9] bg-[#f9fbf9] p-3">
                <svg
                  viewBox={`0 0 ${sparkCoords.w} ${sparkCoords.h}`}
                  className="h-16 w-full overflow-visible"
                  role="img"
                  aria-label={t.trendPreview}
                >
                  {sparkCoords.pts.map((pt, idx) => {
                    if (idx === 0) return null;
                    const prev = sparkCoords.pts[idx - 1];
                    return (
                      <line
                        key={pt.time}
                        x1={prev.x}
                        y1={prev.y}
                        x2={pt.x}
                        y2={pt.y}
                        stroke={pt.color}
                        strokeWidth={2.25}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>
              </div>
            ) : null}

            <div className="mt-3 grid grid-cols-4 gap-2">
              {(aq?.forecast?.points ?? []).slice(0, 4).map((pt) => (
                <div key={pt.time} className="rounded-xl border border-[#eaece9] bg-[#f8faf8] p-2.5 text-center">
                  <span className="block text-[10px] font-medium text-[#64746e] tabular-nums">
                    {shortTime(pt.time)}
                  </span>
                  <strong className="mt-1 block font-[family-name:var(--display)] text-[14px] font-bold tabular-nums text-[#1a2421]">
                    {pt.pm2_5 == null ? "—" : Math.round(pt.pm2_5)}
                  </strong>
                  <span className="block text-[9px] text-[#73827c]">PM₂.₅</span>
                </div>
              ))}
              {!aq?.forecast?.points?.length && (
                <p className="col-span-4 rounded-xl bg-[#f7f9f7] px-3 py-2.5 text-[12px] text-[#64746e]">
                  {t.forecastUnavailable}
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Actionable Daily Plan Highlight */}
      <section className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf2ee] pb-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#527d6e]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t.planProgress} · {completedCount}/{actions.length || 0}
            </div>
            <h2 className="mt-1 font-[family-name:var(--display)] text-[18px] font-bold text-[#1a2421]">
              {t.priorityTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PlanVoiceButton
              city={profile.city}
              aqi={aq?.aqi ?? null}
              actions={actions}
              language={lang}
            />
            <button
              type="button"
              onClick={() => onNavigate("plan")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1f4d3f] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#163a2f]"
            >
              {t.openDailyPlan}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {!loading && planError && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f0d9cf] bg-[#fdf6f3] p-4 text-[12px] text-[#8d4935]"
          >
            <div>
              <strong className="font-semibold">{t.planUnavailable}</strong>
              <p className="mt-0.5 text-[#9b604e]">{t.planUnavailableSub}</p>
            </div>
            {onRetryPlan && (
              <button
                type="button"
                onClick={onRetryPlan}
                className="min-h-[36px] rounded-lg border border-[#e7c7b9] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#8d4935] hover:bg-[#fcf0eb]"
              >
                {t.retry}
              </button>
            )}
          </div>
        )}

        {loading && !primary ? (
          <div className="mt-4 h-28 animate-pulse rounded-xl bg-[#f1f4f1]" />
        ) : primary ? (
          <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-[#d6e3dc] bg-[#f4f8f5] p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="rounded-md bg-[#e1eee7] px-2 py-0.5 text-[#1f4d3f]">
                  {primary.primary ? t.highPriority : t.routineStep}
                </span>
                <span className="text-[#527d6e]">{primary.timing}</span>
                {primary.impact.exposureSaved != null && (
                  <span className="text-[#527d6e] tabular-nums">
                    · ~{primary.impact.exposureSaved} µg·h/m³ saved
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-[family-name:var(--display)] text-[16px] font-bold text-[#1a2421]">
                {primary.title}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#465750]">{primary.instruction}</p>
              <p className="mt-1.5 text-[12px] text-[#5e716a]">{primary.why}</p>
            </div>

            <button
              type="button"
              onClick={() => !primary.completed && onCompleteAction(primary)}
              disabled={primary.completed}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                primary.completed
                  ? "border border-[#cbe0d4] bg-white text-[#1f4d3f]"
                  : "bg-[#1f4d3f] text-white hover:bg-[#163a2f]"
              }`}
            >
              {primary.completed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t.completed}
                </>
              ) : (
                t.markDone
              )}
            </button>
          </div>
        ) : !planError ? (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-[#d9e2dc] bg-[#fafbfa] p-4 text-[13px] text-[#64746e]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#527d6e]" aria-hidden="true" />
            <span>{t.noActions}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
