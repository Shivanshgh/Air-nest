"use client";

import { Award, CheckCircle2, Info, Leaf, ShieldCheck, TrendingDown } from "lucide-react";
import type {
  ActionHistoryEntry,
  ActionRecommendation,
  AirQualityData,
  AirTrendData,
  AuthUser,
  Language,
  SmogBudget,
} from "@/lib/types";
import { AirTrendChart } from "@/components/AirTrendChart";

const copy = {
  en: {
    eyebrow: "Personal environmental impact",
    title: "My Impact",
    subtitle: "Every statistic comes strictly from actions you marked complete and documented emission factors.",
    week: "Last 7 days",
    exposureLabel: "Estimated exposure avoided",
    exposureSubHistory: "From logged account history",
    exposureSubLocal: "From completed plan actions today",
    exposureEmpty: "Complete an action to begin tracking",
    co2Label: "Estimated CO₂ avoided",
    co2Sub: "Calculated only when an action includes a commute factor",
    actionsLabel: "Actions completed today",
    actionsSub: "Since today's plan was generated",
    chartTitle: "7-day progress",
    chartSub: "Daily modeled exposure reduction (µg·h/m³ est.)",
    chartNoteCloud: "Showing up to 7 days of completed actions persisted to your AirNest account.",
    chartNoteLocal: "Only today's completed actions are stored on this device. Sign in under Settings to persist 7-day trends.",
    milestonesTitle: "Achievement milestones",
    milestonesSub: "Unlocked strictly from your real logged actions",
    unlocked: "Unlocked",
    inProgress: "In progress",
    assumptionsTitle: "How these estimates work",
    assumptionsBody:
      "Exposure estimates reflect action-specific assumptions and outdoor PM₂.₅ readings. Household ventilation, room volume, and activity vary. CO₂ savings are shown only when a documented commute emissions factor applies.",
  },
  hi: {
    eyebrow: "व्यक्तिगत पर्यावरणीय प्रभाव",
    title: "मेरा असर",
    subtitle: "यहाँ हर आँकड़ा केवल आपके द्वारा पूरे किए गए कदमों और दस्तावेज़ी गणनाओं पर आधारित है।",
    week: "पिछले 7 दिन",
    exposureLabel: "अनुमानित कम हुआ संपर्क",
    exposureSubHistory: "आपके लॉग किए गए इतिहास से",
    exposureSubLocal: "आज पूरे किए गए योजना कदमों से",
    exposureEmpty: "ट्रैकिंग शुरू करने के लिए कोई कदम पूरा करें",
    co2Label: "अनुमानित CO₂ बचत",
    co2Sub: "केवल तभी गणना की जाती है जब यात्रा कारक लागू हो",
    actionsLabel: "आज पूरे किए गए कदम",
    actionsSub: "आज की योजना बनने के बाद से",
    chartTitle: "7-दिन की प्रगति",
    chartSub: "दैनिक अनुमानित संपर्क बचत (µg·h/m³ est.)",
    chartNoteCloud: "आपके AirNest खाते में सहेजे गए पिछले 7 दिनों के पूरे कदम दिखाए जा रहे हैं।",
    chartNoteLocal: "इस डिवाइस पर केवल आज के कदम सहेजे जाते हैं। 7-दिन के इतिहास के लिए सेटिंग्स में साइन इन करें।",
    milestonesTitle: "उपलब्धि मील के पत्थर",
    milestonesSub: "केवल आपके वास्तविक दर्ज कदमों से अनलॉक",
    unlocked: "अनलॉक",
    inProgress: "प्रगति में",
    assumptionsTitle: "ये अनुमान कैसे बनते हैं",
    assumptionsBody:
      "संपर्क-बचत के अनुमान बाहरी PM₂.₅ और स्पष्ट मान्यताओं पर आधारित हैं। कमरे की बनावट और वेंटिलेशन के अनुसार परिणाम भिन्न हो सकते हैं। CO₂ बचत केवल लागू यात्रा-बदलाव कदमों पर दिखाई जाती है।",
  },
};

export function ImpactView({
  language,
  actions,
  completed,
  history,
  weeklyChart,
  weeklyExposureTotal,
  weeklyCo2Total,
  authUser,
  trends,
  trendsLoading,
  onRetryTrends,
  aq,
  smogBudget,
}: {
  language: Language;
  actions: ActionRecommendation[];
  completed: number;
  history: ActionHistoryEntry[];
  weeklyChart: { dateKey: string; label: string; exposure: number }[];
  weeklyExposureTotal: number;
  weeklyCo2Total: number;
  authUser: AuthUser | null;
  trends: AirTrendData | null;
  trendsLoading: boolean;
  onRetryTrends: () => void;
  aq: AirQualityData | null;
  smogBudget: SmogBudget | null;
}) {
  const t = copy[language];
  const activeDays = weeklyChart.filter((d) => d.exposure > 0).length;

  const milestones = [
    {
      id: "first-step",
      title: language === "hi" ? "पहला कदम" : "First Clean-Air Step",
      desc:
        language === "hi"
          ? "कम से कम 1 दैनिक कार्य पूरा किया"
          : "Completed at least 1 recommended household action",
      achieved: completed >= 1 || history.length >= 1,
    },
    {
      id: "full-day",
      title: language === "hi" ? "पूर्ण दैनिक दिनचर्या" : "Full Day Complete",
      desc:
        language === "hi"
          ? "आज की योजना के सभी कदम पूरे किए"
          : "Completed every action in today's daily routine",
      achieved: actions.length > 0 && completed === actions.length,
    },
    {
      id: "low-carbon",
      title: language === "hi" ? "कम-उत्सर्जन यात्रा" : "Lower-Emission Commute",
      desc:
        language === "hi"
          ? "CO₂ बचत वाला यात्रा कदम दर्ज किया"
          : "Logged a verified lower-emission commute action",
      achieved: weeklyCo2Total > 0,
    },
    {
      id: "consistent-days",
      title: language === "hi" ? "निरंतर सप्ताह" : "3+ Active Days",
      desc:
        language === "hi"
          ? "पिछले 7 दिनों में कम से कम 3 अलग दिनों में कदम दर्ज किए"
          : "Logged exposure-saving actions across at least 3 days",
      achieved: activeDays >= 3,
    },
  ];

  const maxWeeklyBar = Math.max(20, ...weeklyChart.map((d) => d.exposure));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-[#527d6e]">{t.eyebrow}</p>
          <h1 className="mt-1 font-[family-name:var(--display)] text-[26px] font-bold tracking-tight text-[#1a2421] sm:text-[30px]">
            {t.title}
          </h1>
          <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>
        </div>
        <span className="rounded-xl border border-[#e4eae5] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#465750]">
          {t.week}
        </span>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#64746e]">
            <span>{t.exposureLabel}</span>
            <TrendingDown className="h-4 w-4 text-[#1f4d3f]" aria-hidden="true" />
          </div>
          <div className="mt-3 font-[family-name:var(--display)] text-[30px] font-extrabold tracking-tight tabular-nums text-[#1a2421]">
            {weeklyExposureTotal ? `~${weeklyExposureTotal}` : "—"}
            <span className="ml-1.5 text-[13px] font-medium text-[#64746e]">pts</span>
          </div>
          <p className="mt-1.5 text-[12px] text-[#64746e]">
            {weeklyExposureTotal
              ? history.length > 0
                ? t.exposureSubHistory
                : t.exposureSubLocal
              : t.exposureEmpty}
          </p>
        </article>

        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#64746e]">
            <span>{t.co2Label}</span>
            <Leaf className="h-4 w-4 text-[#527d6e]" aria-hidden="true" />
          </div>
          <div className="mt-3 font-[family-name:var(--display)] text-[30px] font-extrabold tracking-tight tabular-nums text-[#1a2421]">
            {weeklyCo2Total ? `~${weeklyCo2Total.toFixed(1)}` : "—"}
            <span className="ml-1.5 text-[13px] font-medium text-[#64746e]">kg</span>
          </div>
          <p className="mt-1.5 text-[12px] text-[#64746e]">{t.co2Sub}</p>
        </article>

        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#64746e]">
            <span>{t.actionsLabel}</span>
            <ShieldCheck className="h-4 w-4 text-[#3b7ca6]" aria-hidden="true" />
          </div>
          <div className="mt-3 font-[family-name:var(--display)] text-[30px] font-extrabold tracking-tight tabular-nums text-[#1a2421]">
            {completed}
            <span className="ml-1 text-[16px] font-semibold text-[#64746e]">/ {actions.length || 0}</span>
          </div>
          <p className="mt-1.5 text-[12px] text-[#64746e]">{t.actionsSub}</p>
        </article>
      </div>

      {/* 7-Day Bar Chart + Milestones */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-2 border-b border-[#edf2ee] pb-4">
            <div>
              <h2 className="font-[family-name:var(--display)] text-[17px] font-bold text-[#1a2421]">
                {t.chartTitle}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#64746e]">{t.chartSub}</p>
            </div>
          </div>

          <div className="mt-5 flex h-44 items-end justify-between gap-2 border-b border-[#edf2ee] pb-3">
            {weeklyChart.map((d) => {
              const heightPct = d.exposure > 0 ? Math.max(10, Math.min(100, (d.exposure / maxWeeklyBar) * 100)) : 4;
              return (
                <div
                  key={d.dateKey}
                  title={`${d.dateKey}: ${d.exposure} pts`}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="text-[10px] font-semibold tabular-nums text-[#527d6e]">
                    {d.exposure > 0 ? Math.round(d.exposure) : ""}
                  </span>
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-[26px] rounded-t-lg transition-all duration-300 ${
                        d.exposure > 0 ? "bg-[#1f4d3f]" : "bg-[#eaece9]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[#64746e]">{d.label}</span>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-[12px] text-[#64746e]">
            {authUser ? t.chartNoteCloud : t.chartNoteLocal}
          </p>
        </article>

        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#edf2ee] pb-4">
            <div>
              <h2 className="font-[family-name:var(--display)] text-[17px] font-bold text-[#1a2421]">
                {t.milestonesTitle}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#64746e]">{t.milestonesSub}</p>
            </div>
            <Award className="h-5 w-5 text-[#527d6e]" aria-hidden="true" />
          </div>

          <div className="mt-4 space-y-2.5">
            {milestones.map((m) => (
              <div
                key={m.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                  m.achieved ? "border-[#cbe0d4] bg-[#f4f8f5]" : "border-[#eaece9] bg-[#fafbfa]"
                }`}
              >
                <CheckCircle2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${m.achieved ? "text-[#1f4d3f]" : "text-[#a4b0ab]"}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[13px] font-semibold text-[#1a2421]">{m.title}</strong>
                    <span
                      className={`text-[11px] font-semibold ${
                        m.achieved ? "text-[#1f4d3f]" : "text-[#7e8c86]"
                      }`}
                    >
                      {m.achieved ? t.unlocked : t.inProgress}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64746e]">{m.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Hourly Trend Analytics & Smog Budget tie-in */}
      <AirTrendChart
        trends={trends}
        loading={trendsLoading}
        onRetry={onRetryTrends}
        currentPm25={aq?.pm2_5 ?? null}
        smogBudget={smogBudget}
        language={language}
      />

      <div className="flex items-start gap-3 rounded-2xl border border-[#d6e3dc] bg-[#f4f8f5] p-4 sm:p-5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1f4d3f]" aria-hidden="true" />
        <div>
          <h3 className="font-[family-name:var(--display)] text-[14px] font-bold text-[#1a2421]">
            {t.assumptionsTitle}
          </h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#465750]">{t.assumptionsBody}</p>
        </div>
      </div>
    </div>
  );
}
