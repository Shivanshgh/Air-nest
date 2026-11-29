"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import {
  BarChart3,
  ChevronDown,
  Leaf,
  ListChecks,
  Settings,
  SlidersHorizontal,
  SunMedium,
  Users,
  Wind,
} from "lucide-react";
import type {
  ActionHistoryEntry,
  ActionRecommendation,
  AirQualityData,
  AirTrendData,
  AuthUser,
  CommunityStats,
  ComparedCity,
  DailyPlan,
  HouseholdProfile,
  Language,
} from "@/lib/types";
import { calculateSmogBudget } from "@/lib/impact/engine";
import { fetchAirQualityWithFallback, fetchTrendsWithFallback } from "@/lib/client/aq-direct";
import { LocationSwitcher } from "@/components/LocationSwitcher";
import { HealthGuidanceCard } from "@/components/HealthGuidanceCard";
import { CityComparison, type CityAqEntry } from "@/components/CityComparison";
import { AirTrendChart } from "@/components/AirTrendChart";
import { TodayOverview } from "@/components/TodayOverview";
import { DailyPlanView, type GuideItem } from "@/components/DailyPlanView";
import { ImpactView } from "@/components/ImpactView";
import { CommunityView } from "@/components/CommunityView";
import { SettingsView, type SettingsTab } from "@/components/SettingsView";

const AirQualityMap = dynamic(() => import("@/components/AirQualityMap"), {
  ssr: false,
  loading: () => (
    <section className="rounded-2xl border border-[#e4eae5] bg-white p-5 sm:p-6">
      <div className="flex h-[320px] items-center justify-center rounded-xl border border-[#dfe6e0] bg-[#f8faf8] text-[12px] text-[#64746e] sm:h-[390px]">
        Loading map…
      </div>
    </section>
  ),
});

type View = "today" | "air_quality" | "plan" | "impact" | "community" | "settings";

const navCopy = {
  en: {
    brandSub: "HOME AIR PLANNER",
    workspaceLabel: "Workspace",
    today: "Today",
    air_quality: "Air Quality",
    plan: "Daily Plan",
    impact: "My Impact",
    community: "Community",
    settings: "Settings",
    airQualityEyebrow: "Live intelligence & comparison",
    airQualityTitle: "Air Quality",
    airQualitySub: "Household health guidance, hourly forecasts, city comparison, and interactive map.",
    savedProfileCloud: "Profile saved to your account and cached on this device.",
    savedProfileLocal: "Saved on this device only (server storage not connected).",
    signInToJoin: "Sign in in Settings to join and contribute",
    memberSingular: "member",
    memberPlural: "members",
    footerTagline: "Calm daily air intelligence for households.",
    footerDisclaimer: "Open-Meteo outdoor estimates · Not medical advice",
  },
  hi: {
    brandSub: "घरेलू वायु योजनाकार",
    workspaceLabel: "मुख्य मेनू",
    today: "आज",
    air_quality: "वायु गुणवत्ता",
    plan: "दैनिक योजना",
    impact: "मेरा असर",
    community: "समुदाय",
    settings: "सेटिंग्स",
    airQualityEyebrow: "लाइव जानकारी व तुलना",
    airQualityTitle: "वायु गुणवत्ता",
    airQualitySub: "परिवार के लिए स्वास्थ्य मार्गदर्शन, प्रति घंटे पूर्वानुमान, शहरों की तुलना और मानचित्र।",
    savedProfileCloud: "जानकारी आपके खाते में सहेजी गई और डिवाइस पर कैश की गई।",
    savedProfileLocal: "केवल इस डिवाइस पर सहेजी गई (सर्वर स्टोरेज जुड़ा नहीं है)।",
    signInToJoin: "जुड़ने के लिए सेटिंग्स में साइन इन करें",
    memberSingular: "सदस्य",
    memberPlural: "सदस्य",
    footerTagline: "परिवारों के लिए शांत और स्पष्ट वायु गुणवत्ता जानकारी।",
    footerDisclaimer: "Open-Meteo बाहरी अनुमान · चिकित्सा सलाह नहीं",
  },
};

const guides: GuideItem[] = [
  {
    id: "filter",
    title: "Make a simple fan filter",
    hi: "पंखे से सरल फ़िल्टर बनाएं",
    tag: "DIY purifier",
    tagHi: "DIY प्यूरीफायर",
    cost: "Low cost",
    costHi: "कम लागत",
    difficulty: "Easy",
    difficultyHi: "आसान",
    evidence: "Evidence varies",
    evidenceHi: "साक्ष्य भिन्न",
    categories: ["indoor", "low_cost"],
    detail:
      "Use a correctly sized, high-efficiency HVAC filter with a compatible box fan. Keep the assembly stable, uncovered and away from curtains. This is not equivalent to a certified purifier; follow the fan maker's safety guidance.",
    detailHi:
      "सही आकार के उच्च-दक्षता फ़िल्टर को संगत बॉक्स पंखे के साथ सुरक्षित रूप से लगाएं। इसे स्थिर, खुला और पर्दों से दूर रखें। यह प्रमाणित प्यूरीफायर के बराबर नहीं है; पंखे के सुरक्षा निर्देशों का पालन करें।",
  },
  {
    id: "seal",
    title: "Seal the gaps that matter",
    hi: "ज़रूरी दरारें बंद करें",
    tag: "Room sealing",
    tagHi: "कमरा सील करना",
    cost: "Low cost",
    costHi: "कम लागत",
    difficulty: "Easy",
    difficultyHi: "आसान",
    evidence: "Practical step",
    evidenceHi: "व्यावहारिक कदम",
    categories: ["indoor", "low_cost", "family"],
    detail:
      "Close obvious gaps around doors and windows during high-pollution periods. Keep required ventilation and combustion-appliance safety clearances; never block exhaust vents.",
    detailHi:
      "अधिक प्रदूषण के समय दरवाज़ों और खिड़कियों की बड़ी दरारें बंद करें। दहन उपकरणों और एग्ज़ॉस्ट वेंट को कभी बंद न करें और आवश्यक सुरक्षा वेंटिलेशन बनाए रखें।",
  },
  {
    id: "ventilate",
    title: "Choose a cleaner time to ventilate",
    hi: "हवा आने का साफ़ समय चुनें",
    tag: "Ventilation",
    tagHi: "वेंटिलेशन",
    cost: "Free",
    costHi: "निःशुल्क",
    difficulty: "Easy",
    difficultyHi: "आसान",
    evidence: "Use live readings",
    evidenceHi: "लाइव माप देखें",
    categories: ["indoor", "low_cost", "family"],
    detail:
      "Compare outdoor PM₂.₅ readings across the day. Briefly ventilate when readings are lower, if available, and close windows when outdoor air worsens.",
    detailHi:
      "दिन भर के बाहरी PM₂.₅ स्तर की तुलना करें। जब स्तर कम हो तब थोड़ी देर हवा आने दें, और बाहर हवा खराब होने पर खिड़कियां बंद कर दें।",
  },
  {
    id: "mask",
    title: "Check the fit of your mask",
    hi: "मास्क की फिट जांचें",
    tag: "Mask fit",
    tagHi: "मास्क फिट",
    cost: "Varies",
    costHi: "अलग-अलग",
    difficulty: "Easy",
    difficultyHi: "आसान",
    evidence: "Fit is essential",
    evidenceHi: "सही फिट ज़रूरी",
    categories: ["family"],
    detail:
      "A well-fitting, certified respirator can reduce particle exposure. Check for gaps around the nose and cheeks; facial hair can interfere with the seal. Masks do not remove gases.",
    detailHi:
      "अच्छी फिट वाला प्रमाणित मास्क कणों के संपर्क को कम कर सकता है। नाक और गालों के पास खाली जगह न रहे इसकी जांच करें। मास्क गैसों को नहीं रोकते।",
  },
  {
    id: "plants",
    title: "Indoor plants: what they can and can't do",
    hi: "घर के पौधे: क्या कर सकते हैं",
    tag: "Myths vs facts",
    tagHi: "मिथक बनाम तथ्य",
    cost: "Varies",
    costHi: "अलग-अलग",
    difficulty: "Easy",
    difficultyHi: "आसान",
    evidence: "Not an air filter",
    evidenceHi: "एयर फ़िल्टर नहीं",
    categories: ["indoor"],
    detail:
      "A few houseplants do not meaningfully clean room air at normal home ventilation rates. Avoid relying on plants in place of source control or filtration.",
    detailHi:
      "सामान्य घर की हवा में कुछ पौधे कमरे की हवा को विशेष रूप से साफ़ नहीं करते। धुएं के नियंत्रण या फ़िल्ट्रेशन की जगह पौधों पर निर्भर न रहें।",
  },
];

const defaultProfile: HouseholdProfile = {
  id: "local-household",
  name: "My household",
  city: "Delhi",
  latitude: 28.6139,
  longitude: 77.209,
  houseType: "apartment",
  cookingFuel: "lpg",
  commuteMode: "metro",
  language: "en",
  members: [{ id: "member-1", ageGroup: "child", vulnerabilities: [] }],
};

export default function Home() {
  const [profile, setProfile] = useState<HouseholdProfile>(defaultProfile);
  const [profileReady, setProfileReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<View>("today");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");
  const [aq, setAq] = useState<AirQualityData | null>(null);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [community, setCommunity] = useState<CommunityStats | null>(null);
  const [history, setHistory] = useState<ActionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [planError, setPlanError] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [planRefreshTick, setPlanRefreshTick] = useState(0);
  const lastForceAqTickRef = useRef(0);
  const lastForceTrendsTickRef = useRef(0);
  const lastForceTrendsAqTickRef = useRef(0);
  const lastForceCompareTickRef = useRef(0);

  // Settings & profile save state
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editSnapshot, setEditSnapshot] = useState<HouseholdProfile | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [aqiAlertThreshold, setAqiAlertThreshold] = useState<number>(150);
  const [resetConfirm, setResetConfirm] = useState(false);

  // Cloud auth state (held strictly in React memory — never localStorage/sessionStorage)
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Community interactive state
  const [communityBusy, setCommunityBusy] = useState(false);
  const [communityFeedback, setCommunityFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [clientNow, setClientNow] = useState<Date | null>(null);

  // City comparison state (up to 3 cities)
  const [comparedCities, setComparedCities] = useState<ComparedCity[]>([]);
  const [comparedData, setComparedData] = useState<Record<string, CityAqEntry>>({});
  const [compareRefreshTick, setCompareRefreshTick] = useState(0);

  // Hourly analytics trends state (past 24h & next 48h)
  const [trends, setTrends] = useState<AirTrendData | null>(null);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsRefreshTick, setTrendsRefreshTick] = useState(0);

  const t = navCopy[profile.language];

  useEffect(() => {
    setClientNow(new Date());
    try {
      const saved = localStorage.getItem("airnest-profile-v1");
      const savedLocRaw = localStorage.getItem("airnest-location-v1");
      const savedLoc = savedLocRaw
        ? (JSON.parse(savedLocRaw) as { city?: string; latitude?: number; longitude?: number })
        : null;
      const hasValidSavedLoc =
        savedLoc &&
        typeof savedLoc.city === "string" &&
        savedLoc.city.trim().length > 0 &&
        Number.isFinite(savedLoc.latitude) &&
        Number.isFinite(savedLoc.longitude);

      if (saved) {
        const p = JSON.parse(saved) as HouseholdProfile;
        if (p && typeof p.city === "string" && Array.isArray(p.members) && p.members.length > 0) {
          setProfile(
            hasValidSavedLoc
              ? {
                  ...p,
                  city: savedLoc!.city!,
                  latitude: savedLoc!.latitude!,
                  longitude: savedLoc!.longitude!,
                }
              : p
          );
        }
      } else {
        setProfile((current) => ({
          ...current,
          id: crypto.randomUUID(),
          ...(hasValidSavedLoc
            ? {
                city: savedLoc!.city!,
                latitude: savedLoc!.latitude!,
                longitude: savedLoc!.longitude!,
              }
            : {}),
        }));
        setEditing(true);
      }
      const lastPlan = localStorage.getItem("airnest-plan-v1");
      if (lastPlan) {
        setPlan(JSON.parse(lastPlan) as DailyPlan);
        setOffline(true);
      }
      const savedThreshold = localStorage.getItem("airnest-aqi-threshold-v1");
      if (savedThreshold && Number.isFinite(Number(savedThreshold))) {
        setAqiAlertThreshold(Number(savedThreshold));
      }
      const savedCompare = localStorage.getItem("airnest-compare-v1");
      if (savedCompare) {
        const parsedCompare = JSON.parse(savedCompare) as ComparedCity[];
        if (Array.isArray(parsedCompare)) {
          setComparedCities(
            parsedCompare
              .filter(
                (c) =>
                  c &&
                  typeof c.id === "string" &&
                  typeof c.city === "string" &&
                  Number.isFinite(c.latitude) &&
                  Number.isFinite(c.longitude)
              )
              .slice(0, 3)
          );
        }
      }
    } catch {
      setEditing(true);
    }
    setProfileReady(true);
  }, []);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { configured?: boolean } | null) => {
        setSupabaseConfigured(Boolean(d?.configured));
      })
      .catch(() => setSupabaseConfigured(false));
  }, []);

  const loadCloudData = useCallback(async (token: string) => {
    try {
      const [profRes, actRes] = await Promise.all([
        fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
        fetch("/api/action", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
      ]);
      if (profRes.ok) {
        const profPayload = (await profRes.json()) as { profile?: HouseholdProfile | null };
        if (profPayload.profile) {
          setProfile(profPayload.profile);
          setEditing(false);
          localStorage.setItem("airnest-profile-v1", JSON.stringify(profPayload.profile));
        }
      }
      if (actRes.ok) {
        const actPayload = (await actRes.json()) as { actions?: ActionHistoryEntry[] };
        if (Array.isArray(actPayload.actions)) {
          setHistory(actPayload.actions);
        }
      }
    } catch {
      // Keep current local state if cloud sync transiently fails.
    }
  }, []);

  useEffect(() => {
    if (!profileReady) return;
    let ignore = false;
    const forceAq = refreshTick !== lastForceAqTickRef.current;
    if (forceAq) {
      lastForceAqTickRef.current = refreshTick;
    }
    async function load() {
      setLoading(true);
      setError(false);
      setPlanError(false);
      let currentAq: AirQualityData | null = null;
      try {
        currentAq = await fetchAirQualityWithFallback(profile.latitude, profile.longitude, {
          forceRefresh: forceAq,
        });
        if (!ignore) {
          setAq(currentAq);
          setOffline(false);
          setError(currentAq.sourceStatus === "unavailable");
        }
      } catch {
        if (!ignore) setError(true);
      }

      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
        const planRes = await fetch("/api/plan", {
          method: "POST",
          headers,
          body: JSON.stringify({
            profile,
            aqi: currentAq ?? undefined,
            forecast: currentAq?.forecast,
            language: profile.language,
          }),
        });
        if (!planRes.ok) throw new Error("plan unavailable");
        const planPayload = await planRes.json();
        const nextPlan = (planPayload.data ?? planPayload.plan ?? planPayload) as DailyPlan;
        if (!ignore && Array.isArray(nextPlan.routine)) {
          setPlan(nextPlan);
          setPlanError(false);
          localStorage.setItem("airnest-plan-v1", JSON.stringify(nextPlan));
        } else if (!ignore) {
          setPlanError(true);
        }
      } catch {
        if (!ignore) setPlanError(true);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    profileReady,
    profile.id,
    profile.latitude,
    profile.longitude,
    profile.language,
    profile.houseType,
    profile.cookingFuel,
    profile.commuteMode,
    profile.members.length,
    accessToken,
    refreshTick,
    planRefreshTick,
  ]);

  const fetchCommunity = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const r = await fetch("/api/community", { headers, cache: "no-store" });
      const d = (await r.json().catch(() => null)) as CommunityStats | null;
      setCommunity(d ?? null);
    } catch {
      setCommunity(null);
    }
  }, [accessToken]);

  useEffect(() => {
    if (view !== "community") return;
    fetchCommunity();
  }, [view, fetchCommunity]);

  useEffect(() => {
    if (!profileReady) return;
    let ignore = false;
    const forceTrends =
      trendsRefreshTick !== lastForceTrendsTickRef.current ||
      refreshTick !== lastForceTrendsAqTickRef.current;
    lastForceTrendsTickRef.current = trendsRefreshTick;
    lastForceTrendsAqTickRef.current = refreshTick;
    setTrendsLoading(true);
    fetchTrendsWithFallback(profile.latitude, profile.longitude, { forceRefresh: forceTrends })
      .then((data) => {
        if (!ignore) setTrends(data);
      })
      .catch(() => {
        if (!ignore) {
          setTrends({
            sourceStatus: "unavailable",
            reason: "network",
            currentTime: null,
            points: [],
            past24h: [],
            next48h: [],
          });
        }
      })
      .finally(() => {
        if (!ignore) setTrendsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [profileReady, profile.latitude, profile.longitude, refreshTick, trendsRefreshTick]);

  const fetchCityAq = useCallback(async (city: ComparedCity, forceRefresh = false): Promise<[string, CityAqEntry]> => {
    try {
      const data = await fetchAirQualityWithFallback(city.latitude, city.longitude, { forceRefresh });
      return [
        city.id,
        {
          loading: false,
          data,
          error: data.sourceStatus === "unavailable" || data.aqi === null,
        },
      ];
    } catch {
      return [city.id, { loading: false, data: null, error: true }];
    }
  }, []);

  useEffect(() => {
    if (!profileReady || comparedCities.length === 0) return;
    let ignore = false;
    const forceCompare = compareRefreshTick !== lastForceCompareTickRef.current;
    lastForceCompareTickRef.current = compareRefreshTick;
    setComparedData((prev) => {
      const next: Record<string, CityAqEntry> = {};
      for (const c of comparedCities) {
        next[c.id] = {
          loading: true,
          data: prev[c.id]?.data ?? null,
          error: false,
        };
      }
      return next;
    });
    Promise.allSettled(comparedCities.map((c) => fetchCityAq(c, forceCompare))).then((settled) => {
      if (ignore) return;
      setComparedData((prev) => {
        const next: Record<string, CityAqEntry> = { ...prev };
        settled.forEach((result, idx) => {
          const city = comparedCities[idx];
          if (!city) return;
          if (result.status === "fulfilled") {
            const [id, entry] = result.value;
            next[id] = entry;
          } else {
            next[city.id] = { loading: false, data: null, error: true };
          }
        });
        return next;
      });
    });
    return () => {
      ignore = true;
    };
  }, [profileReady, comparedCities, compareRefreshTick, fetchCityAq]);

  function handleSelectLocation(loc: { city: string; latitude: number; longitude: number }) {
    setProfile((prev) => {
      const next = { ...prev, ...loc };
      try {
        localStorage.setItem("airnest-profile-v1", JSON.stringify(next));
        localStorage.setItem("airnest-location-v1", JSON.stringify(loc));
      } catch {
        // Ignore storage quota/private browsing errors.
      }
      return next;
    });
  }

  function handleAddComparedCity(city: ComparedCity) {
    setComparedCities((prev) => {
      if (prev.length >= 3) return prev;
      if (prev.some((c) => c.id === city.id)) return prev;
      const next = [...prev, city];
      try {
        localStorage.setItem("airnest-compare-v1", JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  function handleRemoveComparedCity(id: string) {
    setComparedCities((prev) => {
      const next = prev.filter((c) => c.id !== id);
      try {
        localStorage.setItem("airnest-compare-v1", JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
    setComparedData((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function handleRetryComparedCity(city: ComparedCity) {
    setComparedData((prev) => ({
      ...prev,
      [city.id]: { loading: true, data: prev[city.id]?.data ?? null, error: false },
    }));
    const [id, entry] = await fetchCityAq(city, true);
    setComparedData((prev) => ({ ...prev, [id]: entry }));
  }

  const actions = plan?.routine ?? [];
  const completed = actions.filter((a) => a.completed).length;
  const totalExposure = actions.filter((a) => a.completed).reduce((n, a) => n + (a.impact.exposureSaved ?? 0), 0);
  const totalCo2 = actions.filter((a) => a.completed).reduce((n, a) => n + (a.impact.co2SavedKg ?? 0), 0);

  // All Smog Budget math stays in calculateSmogBudget inside src/lib/impact/engine.ts
  const smogBudget = aq?.pm2_5 != null ? calculateSmogBudget(aq.pm2_5, actions) : plan?.smogBudget ?? null;

  // 7-day chart columns ending today (UTC date alignment with Supabase actions_log)
  const weeklyChart = useMemo(() => {
    const dayLetters = ["S", "M", "T", "W", "T", "F", "S"];
    const days: { dateKey: string; label: string; exposure: number }[] = [];
    if (!clientNow) return days;
    const todayKey = clientNow.toISOString().slice(0, 10);
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(clientNow.getTime() - offset * 86400000);
      const dateKey = d.toISOString().slice(0, 10);
      const dayHistory = history.filter((entry) => entry.completedAt.slice(0, 10) === dateKey);
      let exposure = dayHistory.reduce((sum, entry) => sum + (entry.exposureSaved ?? 0), 0);
      if (dateKey === todayKey && exposure === 0 && totalExposure > 0) {
        exposure = totalExposure;
      }
      days.push({ dateKey, label: dayLetters[d.getUTCDay()], exposure });
    }
    return days;
  }, [clientNow, history, totalExposure]);

  const weeklyExposureTotal = useMemo(() => {
    const sum = weeklyChart.reduce((acc, d) => acc + d.exposure, 0);
    return sum > 0 ? Number(sum.toFixed(1)) : 0;
  }, [weeklyChart]);

  const weeklyCo2Total = useMemo(() => {
    if (history.length > 0) {
      const sum = history.reduce((acc, entry) => acc + (entry.co2SavedKg ?? 0), 0);
      return sum > 0 ? sum : totalCo2;
    }
    return totalCo2;
  }, [history, totalCo2]);

  const co2EligibleCompletedAction = useMemo(
    () => actions.find((a) => a.completed && a.impact.co2SavedKg != null && a.impact.co2SavedKg > 0),
    [actions]
  );

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: authMode, email, password }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        accessToken?: string | null;
        user?: AuthUser;
        confirmationRequired?: boolean;
      } | null;
      if (!res.ok) {
        setAuthError(data?.error || "Sign in failed.");
        return;
      }
      if (data?.confirmationRequired) {
        setAuthNotice("Check your email to confirm your account, then sign in.");
        setAuthMode("signin");
        return;
      }
      if (data?.accessToken && data.user) {
        setAccessToken(data.accessToken);
        setAuthUser(data.user);
        setAuthNotice("Signed in. Syncing your household profile…");
        await loadCloudData(data.accessToken);
      }
    } catch {
      setAuthError("Authentication request failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    if (accessToken) {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ mode: "signout" }),
      }).catch(() => undefined);
    }
    setAccessToken(null);
    setAuthUser(null);
    setHistory([]);
    setAuthNotice("Signed out. Local device data remains available.");
  }

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileSaveError(null);
    setLocationError(null);
    setSavingProfile(true);
    try {
      const form = new FormData(e.currentTarget);
      const typedCity = String(form.get("city") || "").trim();
      let location = {
        city: typedCity || profile.city,
        latitude: profile.latitude,
        longitude: profile.longitude,
      };
      if (typedCity && typedCity.toLocaleLowerCase() !== profile.city.toLocaleLowerCase()) {
        try {
          const response = await fetch(`/api/geocode?name=${encodeURIComponent(typedCity)}`);
          if (!response.ok) throw new Error("Location lookup failed");
          const result = (await response.json()) as {
            name: string;
            country?: string;
            latitude: number;
            longitude: number;
          };
          location = {
            city: result.country ? `${result.name}, ${result.country}` : result.name,
            latitude: result.latitude,
            longitude: result.longitude,
          };
        } catch {
          setLocationError("We could not match that city. Check the name or use device location.");
          return;
        }
      }

      const members = profile.members.map((m, i) => ({
        ...m,
        id: m.id || `member-${i + 1}`,
        ageGroup:
          (form.get(`age-${m.id}`) as HouseholdProfile["members"][number]["ageGroup"]) ||
          m.ageGroup ||
          "adult",
        vulnerabilities: form.get(`asthma-${m.id}`) ? (["asthma"] as const) : [],
      }));

      let updated: HouseholdProfile = {
        ...profile,
        ...location,
        houseType: String(form.get("house")) as HouseholdProfile["houseType"],
        cookingFuel: String(form.get("fuel")) as HouseholdProfile["cookingFuel"],
        commuteMode: String(form.get("commute")) as HouseholdProfile["commuteMode"],
        members: members.map((m) => ({ ...m, vulnerabilities: [...m.vulnerabilities] })),
        language: String(form.get("language")) as Language,
      };

      if (supabaseConfigured && accessToken) {
        const res = await fetch("/api/profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(updated),
        });
        const payload = (await res.json().catch(() => null)) as {
          profile?: HouseholdProfile;
          error?: string;
        } | null;
        if (!res.ok || !payload?.profile) {
          setProfileSaveError(payload?.error || "Could not save profile to the server.");
          return;
        }
        updated = payload.profile;
        setSavedNotice(t.savedProfileCloud);
      } else {
        setSavedNotice(t.savedProfileLocal);
      }

      setProfile(updated);
      setEditSnapshot(null);
      localStorage.setItem("airnest-profile-v1", JSON.stringify(updated));
      localStorage.setItem(
        "airnest-location-v1",
        JSON.stringify({
          city: updated.city,
          latitude: updated.latitude,
          longitude: updated.longitude,
        })
      );
      setEditing(false);
      window.setTimeout(() => setSavedNotice(null), 3500);
    } finally {
      setSavingProfile(false);
    }
  }

  async function completeAction(action: ActionRecommendation) {
    const nextActions = plan?.routine.map((a) => (a.id === action.id ? { ...a, completed: true } : a)) ?? [];
    const budgetPm25 = aq?.pm2_5 ?? plan?.smogBudget?.baselineExposure ?? null;
    const updated = plan
      ? { ...plan, routine: nextActions, smogBudget: calculateSmogBudget(budgetPm25, nextActions) }
      : null;
    if (updated) {
      setPlan(updated);
      localStorage.setItem("airnest-plan-v1", JSON.stringify(updated));
    }
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await fetch("/api/action", {
        method: "POST",
        headers,
        body: JSON.stringify({ actionId: action.id, profileId: profile.id }),
      });
      if (res.ok && accessToken) {
        const histRes = await fetch("/api/action", {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        if (histRes.ok) {
          const histData = (await histRes.json()) as { actions?: ActionHistoryEntry[] };
          if (Array.isArray(histData.actions)) setHistory(histData.actions);
        }
      }
    } catch {
      // Local completion remains available offline.
    }
  }

  function locate() {
    setLocationError(null);
    setLocationNote(null);
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProfile((p) => ({
          ...p,
          city: "Current location",
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        }));
        setLocationNote(
          `Coordinates updated (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}). Save profile to apply.`
        );
      },
      () => setLocationError("Could not access device location. Check browser permissions or enter your city."),
      { timeout: 8000 }
    );
  }

  async function handleCommunityAction(actionType: "join" | "complete_action", actionId?: string) {
    if (!community?.id) return;
    if (!accessToken) {
      setCommunityFeedback({ text: t.signInToJoin, isError: true });
      return;
    }
    setCommunityBusy(true);
    setCommunityFeedback(null);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(
          actionType === "join"
            ? { action: "join", communityId: community.id }
            : { action: "complete_action", communityId: community.id, actionId }
        ),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        duplicate?: boolean;
        stats?: CommunityStats | null;
      } | null;
      if (data?.stats) {
        setCommunity(data.stats);
      }
      if (!res.ok) {
        setCommunityFeedback({ text: data?.error || "Community update failed.", isError: true });
        return;
      }
      setCommunityFeedback({
        text:
          actionType === "join"
            ? "You joined the community challenge."
            : "Your verified CO₂-saving action was added to the community aggregate.",
      });
    } catch {
      setCommunityFeedback({ text: "Community service is temporarily unavailable.", isError: true });
    } finally {
      setCommunityBusy(false);
    }
  }

  function clearLocalData() {
    try {
      localStorage.removeItem("airnest-profile-v1");
      localStorage.removeItem("airnest-location-v1");
      localStorage.removeItem("airnest-plan-v1");
      localStorage.removeItem("airnest-aqi-threshold-v1");
      localStorage.removeItem("airnest-compare-v1");
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("airnest-aq-cache-v1:") || key.startsWith("airnest-trends-cache-v1:"))) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage errors.
    }
    setProfile({ ...defaultProfile, id: crypto.randomUUID() });
    setComparedCities([]);
    setComparedData({});
    setPlan(null);
    setResetConfirm(false);
    setEditing(true);
    setSavedNotice("Local device data cleared.");
    window.setTimeout(() => setSavedNotice(null), 2500);
  }

  const menu: { id: View; label: string; icon: typeof SunMedium }[] = [
    { id: "today", label: t.today, icon: SunMedium },
    { id: "air_quality", label: t.air_quality, icon: Wind },
    { id: "plan", label: t.plan, icon: ListChecks },
    { id: "impact", label: t.impact, icon: BarChart3 },
    { id: "community", label: t.community, icon: Users },
    { id: "settings", label: t.settings, icon: Settings },
  ];

  const activeNavItem = menu.find((m) => m.id === view) ?? menu[0];

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#1a2421] md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-[#e4eae5] md:bg-white md:p-5">
        <div>
          <button
            type="button"
            onClick={() => setView("today")}
            className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-opacity hover:opacity-90"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1f4d3f] text-white">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              <strong className="block font-[family-name:var(--display)] text-[17px] font-bold tracking-tight text-[#1a2421]">
                AirNest
              </strong>
              <span className="block text-[10px] font-semibold tracking-wider text-[#527d6e]">
                {t.brandSub}
              </span>
            </span>
          </button>

          <p className="mt-6 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#7e8c86]">
            {t.workspaceLabel}
          </p>

          <nav aria-label="Main navigation" className="mt-2 space-y-1">
            {menu.map(({ id, label, icon: Icon }) => {
              const selected = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors ${
                    selected
                      ? "bg-[#eff5f1] text-[#1f4d3f]"
                      : "text-[#52625c] hover:bg-[#f6f8f6] hover:text-[#1a2421]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${selected ? "text-[#1f4d3f]" : "text-[#6d7c76]"}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Household Profile Card */}
        <button
          type="button"
          onClick={() => {
            setView("settings");
            setSettingsTab("profile");
          }}
          className="flex w-full items-center gap-3 rounded-2xl border border-[#e4eae5] bg-[#f8faf8] p-3 text-left transition-colors hover:border-[#c8d8ce] hover:bg-[#f2f6f3]"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1f4d3f] font-[family-name:var(--display)] text-[13px] font-bold text-white">
            {profile.city.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block truncate text-[13px] font-semibold text-[#1a2421]">
              {profile.city}
            </strong>
            <span className="block text-[11px] text-[#64746e]">
              {profile.members.length}{" "}
              {profile.members.length === 1 ? t.memberSingular : t.memberPlural}
            </span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#6d7c76]" aria-hidden="true" />
        </button>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#e4eae5] bg-[#f6f8f6]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 text-[13px]">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1f4d3f] text-white md:hidden">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="hidden font-medium text-[#64746e] sm:inline">AirNest</span>
            <span className="hidden text-[#9aa8a2] sm:inline" aria-hidden="true">
              /
            </span>
            <strong className="truncate font-[family-name:var(--display)] font-semibold text-[#1a2421]">
              {activeNavItem.label}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <LocationSwitcher
              city={profile.city}
              language={profile.language}
              onSelectLocation={handleSelectLocation}
            />

            <button
              type="button"
              aria-label="Edit household profile"
              onClick={() => {
                setView("settings");
                setSettingsTab("profile");
                setEditing(true);
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#dfe6e0] bg-white text-[#465750] shadow-2xs transition-colors hover:bg-[#f8faf8] hover:text-[#1a2421]"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Toggle language"
              onClick={() => {
                const nextLang: Language = profile.language === "en" ? "hi" : "en";
                const updated = { ...profile, language: nextLang };
                setProfile(updated);
                try {
                  localStorage.setItem("airnest-profile-v1", JSON.stringify(updated));
                } catch {
                  // Ignore storage errors.
                }
              }}
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#dfe6e0] bg-white px-3 text-[12px] font-semibold text-[#1f4d3f] shadow-2xs transition-colors hover:bg-[#f8faf8]"
            >
              <span>{profile.language === "en" ? "EN" : "हि"}</span>
              <ChevronDown className="h-3 w-3 text-[#6d7c76]" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-8 md:pb-10">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {view === "today" && (
              <TodayOverview
                profile={profile}
                aq={aq}
                plan={plan}
                trends={trends}
                smogBudget={smogBudget}
                loading={loading}
                error={error}
                planError={planError}
                offline={offline}
                aqiAlertThreshold={aqiAlertThreshold}
                clientNow={clientNow}
                onRefresh={() => setRefreshTick((n) => n + 1)}
                onRetryPlan={() => setPlanRefreshTick((n) => n + 1)}
                onCompleteAction={completeAction}
                onNavigate={(nextView) => setView(nextView)}
              />
            )}

            {view === "air_quality" && (
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-[#527d6e]">
                    {t.airQualityEyebrow}
                  </p>
                  <h1 className="mt-1 font-[family-name:var(--display)] text-[26px] font-bold tracking-tight text-[#1a2421] sm:text-[30px]">
                    {t.airQualityTitle}
                  </h1>
                  <p className="mt-1 text-[13px] text-[#64746e]">{t.airQualitySub}</p>
                </div>

                <HealthGuidanceCard
                  aqi={aq?.aqi ?? null}
                  profile={profile}
                  language={profile.language}
                  loading={loading}
                />

                <AirTrendChart
                  trends={trends}
                  loading={trendsLoading}
                  onRetry={() => setTrendsRefreshTick((n) => n + 1)}
                  currentPm25={aq?.pm2_5 ?? null}
                  smogBudget={smogBudget}
                  language={profile.language}
                />

                <CityComparison
                  activeLocation={{
                    city: profile.city,
                    latitude: profile.latitude,
                    longitude: profile.longitude,
                  }}
                  comparedCities={comparedCities}
                  comparedData={comparedData}
                  onAddCity={handleAddComparedCity}
                  onRemoveCity={handleRemoveComparedCity}
                  onRetryCity={handleRetryComparedCity}
                  onRefreshAll={() => setCompareRefreshTick((n) => n + 1)}
                  language={profile.language}
                />

                <AirQualityMap
                  activeLocation={{
                    city: profile.city,
                    latitude: profile.latitude,
                    longitude: profile.longitude,
                  }}
                  activeAq={aq}
                  comparedCities={comparedCities}
                  comparedData={comparedData}
                  onSelectLocation={handleSelectLocation}
                  language={profile.language}
                />
              </div>
            )}

            {view === "plan" && (
              <DailyPlanView
                profile={profile}
                aq={aq}
                plan={plan}
                smogBudget={smogBudget}
                loading={loading}
                planError={planError}
                onRetryPlan={() => setPlanRefreshTick((n) => n + 1)}
                guides={guides}
                onCompleteAction={completeAction}
              />
            )}

            {view === "impact" && (
              <ImpactView
                language={profile.language}
                actions={actions}
                completed={completed}
                history={history}
                weeklyChart={weeklyChart}
                weeklyExposureTotal={weeklyExposureTotal}
                weeklyCo2Total={weeklyCo2Total}
                authUser={authUser}
                trends={trends}
                trendsLoading={trendsLoading}
                onRetryTrends={() => setTrendsRefreshTick((n) => n + 1)}
                aq={aq}
                smogBudget={smogBudget}
              />
            )}

            {view === "community" && (
              <CommunityView
                language={profile.language}
                community={community}
                accessToken={accessToken}
                communityBusy={communityBusy}
                communityFeedback={communityFeedback}
                co2EligibleCompletedAction={co2EligibleCompletedAction}
                weeklyCo2Total={weeklyCo2Total}
                onCommunityAction={handleCommunityAction}
                onGoToAuth={() => {
                  setView("settings");
                  setSettingsTab("profile");
                }}
              />
            )}

            {view === "settings" && (
              <SettingsView
                profile={profile}
                setProfile={setProfile}
                settingsTab={settingsTab}
                setSettingsTab={setSettingsTab}
                editing={editing}
                setEditing={setEditing}
                editSnapshot={editSnapshot}
                setEditSnapshot={setEditSnapshot}
                savingProfile={savingProfile}
                profileSaveError={profileSaveError}
                setProfileSaveError={setProfileSaveError}
                locationError={locationError}
                setLocationError={setLocationError}
                locationNote={locationNote}
                setLocationNote={setLocationNote}
                savedNotice={savedNotice}
                supabaseConfigured={supabaseConfigured}
                authUser={authUser}
                authMode={authMode}
                setAuthMode={setAuthMode}
                authBusy={authBusy}
                authError={authError}
                setAuthError={setAuthError}
                authNotice={authNotice}
                aqiAlertThreshold={aqiAlertThreshold}
                onChangeAlertThreshold={(next) => {
                  setAqiAlertThreshold(next);
                  try {
                    localStorage.setItem("airnest-aqi-threshold-v1", String(next));
                  } catch {
                    // Ignore storage errors.
                  }
                  setSavedNotice(`Reminder threshold set to ${next} AQI on this device.`);
                  window.setTimeout(() => setSavedNotice(null), 2500);
                }}
                resetConfirm={resetConfirm}
                setResetConfirm={setResetConfirm}
                onAuth={handleAuth}
                onSignOut={handleSignOut}
                onSaveProfile={saveProfile}
                onLocate={locate}
                onClearLocalData={clearLocalData}
              />
            )}
          </motion.div>
        </main>

        {/* Subtle Footer */}
        <footer className="hidden border-t border-[#e4eae5] bg-[#f6f8f6] px-6 py-4 text-[11px] text-[#6d7c76] md:flex md:items-center md:justify-between lg:px-8">
          <span className="flex items-center gap-2">
            <strong className="font-semibold text-[#1f4d3f]">AirNest</strong>
            <span>·</span>
            <span>{t.footerTagline}</span>
          </span>
          <span>{t.footerDisclaimer}</span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-[#e4eae5] bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {menu.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors ${
                active ? "text-[#1f4d3f]" : "text-[#64746e]"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-[#1f4d3f]" : "text-[#73827c]"}`} aria-hidden="true" />
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
