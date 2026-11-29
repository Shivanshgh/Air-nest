"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Info,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunrise,
} from "lucide-react";
import { getAqiBand } from "@/lib/aq-bands";
import type { ActionRecommendation, AirQualityData, DailyPlan, HouseholdProfile, Language, SmogBudget } from "@/lib/types";
import { PlanVoiceButton } from "@/components/PlanVoiceButton";

export type GuideFilter = "all" | "indoor" | "low_cost" | "family";

export type GuideItem = {
  id: string;
  title: string;
  hi: string;
  tag: string;
  tagHi: string;
  cost: string;
  costHi: string;
  difficulty: string;
  difficultyHi: string;
  evidence: string;
  evidenceHi: string;
  categories: Exclude<GuideFilter, "all">[];
  detail: string;
  detailHi: string;
};

type InsightPromptKey = "why_priority" | "ventilation" | "household_fit" | "budget";

const copy = {
  en: {
    eyebrow: "Daily action plan & AI insights",
    title: "Your routine for cleaner air",
    subtitle: "Prioritized actions tailored to your household profile and current Open-Meteo conditions.",
    tabPlan: "Daily plan",
    tabGuides: "Home guides",
    progressLabel: "Today's progress",
    completeSuffix: "completed",
    priorityHigh: "High priority",
    priorityRoutine: "Routine",
    pending: "Pending",
    done: "Completed",
    markDone: "Mark complete",
    whyLabel: "Why this helps",
    assumptionsLabel: "Assumptions & basis",
    noImpact: "Qualitative step (no numeric estimate claimed)",
    aiTitle: "AI & Engine Insights",
    aiBadgeEnriched: "Claude copy enrichment + deterministic rules",
    aiBadgeRules: "Deterministic rule engine",
    aiLeadUnavailable: "Live air quality data is currently unavailable; insights will update once Open-Meteo readings load.",
    prompts: {
      why_priority: "Why these actions?",
      ventilation: "When to ventilate?",
      household_fit: "Tailored to my home?",
      budget: "How Smog Budget updates?",
    } as Record<InsightPromptKey, string>,
    morning: "Morning",
    afternoon: "Afternoon",
    evening: "Evening",
    emptyPlan: "Daily recommendations will populate as soon as air quality readings are available.",
    searchGuides: "Search practical home guides",
    filterAll: "All",
    filterIndoor: "Indoor air",
    filterLowCost: "Low cost",
    filterFamily: "Family",
    noMatchingGuides: "No guides match your search.",
    openGuide: "Read safety note",
    closeGuide: "Hide note",
    safetyFooter: "Effectiveness varies by product, room size, and ventilation. Follow manufacturer safety guidance.",
    planUnavailable: "Daily plan could not be refreshed right now.",
    planUnavailableSub: "Please retry generating today's household plan.",
    retry: "Retry",
  },
  hi: {
    eyebrow: "दैनिक कार्य योजना व AI अंतर्दृष्टि",
    title: "साफ़ हवा के लिए आज की दिनचर्या",
    subtitle: "आपके परिवार की प्रोफ़ाइल और वर्तमान Open-Meteo स्थिति के अनुसार प्राथमिकता वाले कदम।",
    tabPlan: "दैनिक योजना",
    tabGuides: "घरेलू गाइड",
    progressLabel: "आज की प्रगति",
    completeSuffix: "पूरे हुए",
    priorityHigh: "उच्च प्राथमिकता",
    priorityRoutine: "नियमित",
    pending: "बाकी",
    done: "पूरा हुआ",
    markDone: "पूरा करें",
    whyLabel: "यह क्यों मददगार है",
    assumptionsLabel: "आधार व अनुमान",
    noImpact: "गुणात्मक कदम (कोई संख्यात्मक दावा नहीं)",
    aiTitle: "AI और नियम आधारित अंतर्दृष्टि",
    aiBadgeEnriched: "Claude व्याख्या + नियम इंजन",
    aiBadgeRules: "नियम आधारित इंजन",
    aiLeadUnavailable: "अभी लाइव वायु डेटा उपलब्ध नहीं है; Open-Meteo रीडिंग लोड होते ही अंतर्दृष्टि अपडेट होगी।",
    prompts: {
      why_priority: "ये कदम क्यों चुने गए?",
      ventilation: "खिड़कियाँ कब खोलें?",
      household_fit: "मेरे घर के अनुसार?",
      budget: "स्मॉग बजट कैसे बदलता है?",
    } as Record<InsightPromptKey, string>,
    morning: "सुबह",
    afternoon: "दोपहर",
    evening: "शाम",
    emptyPlan: "वायु गुणवत्ता डेटा उपलब्ध होने पर आज की सिफारिशें यहाँ दिखाई देंगी।",
    searchGuides: "उपयोगी घरेलू सुझाव खोजें",
    filterAll: "सभी",
    filterIndoor: "घर के अंदर",
    filterLowCost: "कम लागत",
    filterFamily: "परिवार",
    noMatchingGuides: "खोज से मेल खाने वाला कोई गाइड नहीं मिला।",
    openGuide: "सुरक्षा नोट पढ़ें",
    closeGuide: "नोट छुपाएँ",
    safetyFooter: "प्रभावशीलता कमरे के आकार, वेंटिलेशन और उपकरण के उपयोग पर निर्भर करती है। निर्माता के सुरक्षा निर्देशों का पालन करें।",
    planUnavailable: "अभी दैनिक योजना रीफ्रेश नहीं हो सकी।",
    planUnavailableSub: "कृपया आज की घरेलू योजना पुनः लोड करने का प्रयास करें।",
    retry: "पुनः प्रयास करें",
  },
};

export function DailyPlanView({
  profile,
  aq,
  plan,
  smogBudget,
  loading,
  planError = false,
  onRetryPlan,
  guides,
  onCompleteAction,
}: {
  profile: HouseholdProfile;
  aq: AirQualityData | null;
  plan: DailyPlan | null;
  smogBudget: SmogBudget | null;
  loading: boolean;
  planError?: boolean;
  onRetryPlan?: () => void;
  guides: GuideItem[];
  onCompleteAction: (action: ActionRecommendation) => void;
}) {
  const lang: Language = profile.language;
  const t = copy[lang];
  const [subTab, setSubTab] = useState<"plan" | "guides">("plan");
  const [activePrompt, setActivePrompt] = useState<InsightPromptKey>("why_priority");
  const [query, setQuery] = useState("");
  const [guideFilter, setGuideFilter] = useState<GuideFilter>("all");
  const [activeGuide, setActiveGuide] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (subTab !== "guides") return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [subTab]);

  const actions = plan?.routine ?? [];
  const completedCount = actions.filter((a) => a.completed).length;
  const progressPct = actions.length > 0 ? Math.round((completedCount / actions.length) * 100) : 0;
  const band = getAqiBand(aq?.aqi ?? null);

  const hasSensitive = useMemo(
    () =>
      profile.members.some(
        (m) =>
          m.ageGroup === "child" ||
          m.ageGroup === "older_adult" ||
          m.vulnerabilities.includes("asthma") ||
          m.vulnerabilities.includes("heart_lung")
      ),
    [profile.members]
  );

  const insightAnswer = useMemo(() => {
    if (!aq || aq.aqi == null) return t.aiLeadUnavailable;
    const roundedAqi = Math.round(aq.aqi);
    const pm25Str = aq.pm2_5 != null ? `${aq.pm2_5.toFixed(1)} µg/m³` : "—";

    if (activePrompt === "why_priority") {
      return lang === "hi"
        ? `${profile.city} में वर्तमान US AQI ${roundedAqi} (${band?.label.hi ?? aq.category}) और PM₂.₅ ${pm25Str} है। ${
            hasSensitive
              ? "चूंकि आपके परिवार में बच्चे, वरिष्ठ सदस्य या सांस की संवेदनशीलता शामिल है, इसलिए बाहरी संपर्क कम रखने वाले कदमों को सर्वोच्च प्राथमिकता दी गई है।"
              : "दैनिक संपर्क कम रखने के लिए सुबह की गतिविधि और वेंटिलेशन के समय को प्राथमिकता दी गई है।"
          }`
        : `In ${profile.city}, current outdoor US AQI is ${roundedAqi} (${band?.label.en ?? aq.category}) with PM₂.₅ at ${pm25Str}. ${
            hasSensitive
              ? "Because your household includes children, older adults, or respiratory sensitivity, steps reducing peak outdoor exposure are prioritized first."
              : "Morning outdoor timing and cleaner-window ventilation are prioritized to reduce avoidable particle buildup."
          }`;
    }

    if (activePrompt === "ventilation") {
      const afternoonAction = actions.find((a) => a.id === "afternoon-ventilate");
      return afternoonAction
        ? `${afternoonAction.timing}: ${afternoonAction.instruction}`
        : lang === "hi"
          ? "तभी खिड़कियाँ थोड़ी देर खोलें जब Open-Meteo पूर्वानुमान में बाहर का PM₂.₅ वर्तमान स्तर से स्पष्ट रूप से कम हो।"
          : "Open windows only briefly when upcoming Open-Meteo hourly readings show lower outdoor PM₂.₅ than right now.";
    }

    if (activePrompt === "household_fit") {
      return lang === "hi"
        ? `यह योजना आपके घर (${profile.houseType}), खाना पकाने के ईंधन (${profile.cookingFuel}), और यात्रा माध्यम (${profile.commuteMode}) के अनुसार बनाई गई है — इसमें कोई मनगढ़ंत डेटा शामिल नहीं है।`
        : `Recommendations account for your ${profile.houseType} home, ${profile.cookingFuel} cooking fuel, ${profile.commuteMode} commute, and ${profile.members.length} household member${profile.members.length === 1 ? "" : "s"}.`;
    }

    return smogBudget?.basis ?? t.aiLeadUnavailable;
  }, [activePrompt, aq, band, actions, hasSensitive, lang, profile, smogBudget?.basis, t.aiLeadUnavailable]);

  const matchingGuides = useMemo(
    () =>
      guides.filter((g) => {
        const matchesFilter = guideFilter === "all" || g.categories.includes(guideFilter);
        const haystack = `${g.title} ${g.hi} ${g.tag} ${g.tagHi} ${g.detail} ${g.detailHi}`.toLowerCase();
        return matchesFilter && haystack.includes(query.toLowerCase().trim());
      }),
    [guides, query, guideFilter]
  );

  return (
    <div className="space-y-5">
      {/* Page Title & Segmented Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-[#527d6e]">{t.eyebrow}</p>
          <h1 className="mt-1 font-[family-name:var(--display)] text-[26px] font-bold tracking-tight text-[#1a2421] sm:text-[30px]">
            {t.title}
          </h1>
          <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>
        </div>

        <div role="tablist" aria-label="Daily plan sections" className="inline-flex rounded-xl bg-[#e9eeea] p-1">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "plan"}
            onClick={() => setSubTab("plan")}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-[12px] font-semibold transition-colors ${
              subTab === "plan" ? "bg-white text-[#1a2421] shadow-2xs" : "text-[#586862] hover:text-[#1a2421]"
            }`}
          >
            {t.tabPlan}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "guides"}
            onClick={() => setSubTab("guides")}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-[12px] font-semibold transition-colors ${
              subTab === "guides" ? "bg-white text-[#1a2421] shadow-2xs" : "text-[#586862] hover:text-[#1a2421]"
            }`}
          >
            {t.tabGuides} ({guides.length})
          </button>
        </div>
      </div>

      {subTab === "plan" ? (
        <>
          {!loading && planError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f0d9cf] bg-[#fdf6f3] p-4 text-[13px] text-[#8d4935]"
            >
              <div>
                <strong className="font-semibold">{t.planUnavailable}</strong>
                <p className="mt-0.5 text-[12px] text-[#9b604e]">{t.planUnavailableSub}</p>
              </div>
              {onRetryPlan && (
                <button
                  type="button"
                  onClick={onRetryPlan}
                  className="min-h-[38px] rounded-xl border border-[#e7c7b9] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#8d4935] hover:bg-[#fcf0eb]"
                >
                  {t.retry}
                </button>
              )}
            </div>
          )}

          {/* Progress Bar & Voice Control */}
          <section className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[12px] font-semibold text-[#527d6e]">{t.progressLabel}</span>
                <div className="mt-0.5 font-[family-name:var(--display)] text-[20px] font-bold tabular-nums text-[#1a2421]">
                  {completedCount} / {actions.length || 0}{" "}
                  <span className="text-[13px] font-medium text-[#64746e]">{t.completeSuffix}</span>
                </div>
              </div>
              <PlanVoiceButton
                city={profile.city}
                aqi={aq?.aqi ?? null}
                actions={actions}
                language={lang}
              />
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#edf2ee]">
              <div
                className="h-full rounded-full bg-[#1f4d3f] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </section>

          {/* Integrated AI & Engine Insights Section */}
          <section
            aria-label={t.aiTitle}
            className="rounded-2xl border border-[#d6e3dc] bg-[#f4f8f5] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#1f4d3f] border border-[#dce6df]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="font-[family-name:var(--display)] text-[16px] font-bold text-[#1a2421]">
                  {t.aiTitle}
                </h2>
              </div>
              <span className="text-[11px] font-medium text-[#527d6e]">
                {plan?.source === "ai" ? t.aiBadgeEnriched : t.aiBadgeRules}
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2" role="group" aria-label="Insight topics">
              {(Object.keys(t.prompts) as InsightPromptKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActivePrompt(key)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    activePrompt === key
                      ? "border-[#1f4d3f] bg-[#1f4d3f] text-white"
                      : "border-[#d4e0d8] bg-white text-[#344941] hover:bg-[#ebf3ee]"
                  }`}
                >
                  {t.prompts[key]}
                </button>
              ))}
            </div>

            <p className="mt-3.5 rounded-xl border border-[#dfe9e2] bg-white p-4 text-[13px] leading-relaxed text-[#2e3e38]">
              {insightAnswer}
            </p>
          </section>

          {/* Action Cards */}
          {loading && actions.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-56 animate-pulse rounded-2xl bg-[#ebefec]" />
              ))}
            </div>
          ) : actions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d9e2dc] bg-white p-8 text-center text-[13px] text-[#64746e]">
              {t.emptyPlan}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {(["morning", "afternoon", "evening"] as const).map((period) => {
                const periodActions = actions.filter((a) => a.period === period);
                const PeriodIcon = period === "morning" ? Sunrise : period === "afternoon" ? Sun : Moon;
                return (
                  <div key={period} className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <PeriodIcon className="h-4 w-4 text-[#1f4d3f]" aria-hidden="true" />
                        <h3 className="font-[family-name:var(--display)] text-[14px] font-bold text-[#1a2421]">
                          {t[period]}
                        </h3>
                      </div>
                      <span className="text-[11px] text-[#64746e] tabular-nums">
                        {period === "morning" ? "07:00–11:00" : period === "afternoon" ? "11:00–17:00" : "17:00–22:00"}
                      </span>
                    </div>

                    {periodActions.map((action) => (
                      <article
                        key={action.id}
                        className={`flex flex-col justify-between rounded-2xl border p-4 shadow-2xs transition-colors ${
                          action.completed
                            ? "border-[#cfe2d7] bg-[#f7faf8]"
                            : "border-[#e4eae5] bg-white hover:border-[#c8d8ce]"
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span
                              className={`rounded-md px-2 py-0.5 font-semibold ${
                                action.primary
                                  ? "bg-[#e3efe8] text-[#1f4d3f]"
                                  : "bg-[#f1f4f1] text-[#52625c]"
                              }`}
                            >
                              {action.primary ? t.priorityHigh : t.priorityRoutine}
                            </span>
                            <span
                              className={`font-semibold ${
                                action.completed ? "text-[#1f4d3f]" : "text-[#73827c]"
                              }`}
                            >
                              {action.completed ? t.done : t.pending}
                            </span>
                          </div>

                          <h4
                            className={`mt-2.5 font-[family-name:var(--display)] text-[15px] font-bold leading-snug ${
                              action.completed ? "line-through text-[#64746e]" : "text-[#1a2421]"
                            }`}
                          >
                            {action.title}
                          </h4>
                          <p className="mt-1.5 text-[12px] leading-relaxed text-[#465750]">{action.instruction}</p>

                          <div className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-[#527d6e]">
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{action.timing}</span>
                          </div>

                          <div className="mt-3 rounded-xl bg-[#f7f9f7] p-3 text-[11px] leading-relaxed text-[#52625c]">
                            <strong className="block font-semibold text-[#1a2421]">{t.whyLabel}</strong>
                            {action.why}
                          </div>
                        </div>

                        <div className="mt-4 space-y-2.5 border-t border-[#edf2ee] pt-3">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#527d6e] tabular-nums">
                            <span>
                              {action.impact.exposureSaved != null
                                ? `~${action.impact.exposureSaved} µg·h/m³`
                                : action.impact.co2SavedKg != null
                                  ? `~${action.impact.co2SavedKg} kg CO₂`
                                  : t.noImpact}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={action.completed}
                            onClick={() => !action.completed && onCompleteAction(action)}
                            className={`inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-colors ${
                              action.completed
                                ? "border border-[#cbe0d4] bg-[#eef5f1] text-[#1f4d3f]"
                                : "bg-[#1f4d3f] text-white hover:bg-[#163a2f]"
                            }`}
                          >
                            {action.completed && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                            {action.completed ? t.done : t.markDone}
                          </button>

                          {action.assumptions.length > 0 && (
                            <details className="text-[11px] text-[#64746e]">
                              <summary className="cursor-pointer font-medium hover:text-[#1a2421]">
                                {t.assumptionsLabel}
                              </summary>
                              <p className="mt-1 leading-relaxed">{action.assumptions.join(" ")}</p>
                            </details>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Home Guides (Hack Library) */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#73827c]" aria-hidden="true" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchGuides}
                aria-label={t.searchGuides}
                className="h-11 w-full rounded-xl border border-[#dfe6e0] bg-white pl-10 pr-14 text-[13px] text-[#1a2421] placeholder:text-[#7e8c86] focus:border-[#1f4d3f] focus:outline-none"
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-[#e4eae5] px-1.5 py-0.5 text-[10px] text-[#73827c]">
                ⌘K
              </kbd>
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter home guides">
              {(
                [
                  ["all", t.filterAll],
                  ["indoor", t.filterIndoor],
                  ["low_cost", t.filterLowCost],
                  ["family", t.filterFamily],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGuideFilter(key)}
                  className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    guideFilter === key
                      ? "border-[#1f4d3f] bg-[#1f4d3f] text-white"
                      : "border-[#e4eae5] bg-white text-[#52625c] hover:bg-[#f2f6f3]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {matchingGuides.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d9e2dc] bg-white p-6 text-center text-[13px] text-[#64746e]">
              {t.noMatchingGuides}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {matchingGuides.map((g) => {
                const open = activeGuide === g.id;
                return (
                  <article
                    key={g.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-medium text-[#527d6e]">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{lang === "hi" ? g.tagHi : g.tag}</span>
                        <span aria-hidden="true">·</span>
                        <span>{lang === "hi" ? g.costHi : g.cost}</span>
                        <span aria-hidden="true">·</span>
                        <span>{lang === "hi" ? g.difficultyHi : g.difficulty}</span>
                      </div>
                      <h3 className="mt-2 font-[family-name:var(--display)] text-[16px] font-bold text-[#1a2421]">
                        {lang === "hi" ? g.hi : g.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#465750]">
                        {lang === "hi" ? g.detailHi : g.detail}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-[#edf2ee] pt-3">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#64746e]">
                        <span>{lang === "hi" ? g.evidenceHi : g.evidence}</span>
                        <button
                          type="button"
                          onClick={() => setActiveGuide(open ? null : g.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[#1f4d3f] hover:underline"
                        >
                          {open ? t.closeGuide : t.openGuide}
                          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
                        </button>
                      </div>
                      {open && (
                        <p className="mt-2.5 flex items-start gap-2 rounded-xl bg-[#f7f9f7] p-3 text-[11px] leading-relaxed text-[#52625c]">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#527d6e]" aria-hidden="true" />
                          <span>{t.safetyFooter}</span>
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
