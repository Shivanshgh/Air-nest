"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import dynamic from "next/dynamic";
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
import { LocationSwitcher } from "@/components/LocationSwitcher";
import { HealthGuidanceCard } from "@/components/HealthGuidanceCard";
import { CityComparison, type CityAqEntry } from "@/components/CityComparison";
import { AirTrendChart } from "@/components/AirTrendChart";
import { PlanVoiceButton } from "@/components/PlanVoiceButton";

const AirQualityMap = dynamic(() => import("@/components/AirQualityMap"), {
  ssr: false,
  loading: () => (
    <section className="mt-4 rounded-xl border border-[#e7ece8] bg-white p-4 sm:p-5">
      <div className="flex h-[320px] items-center justify-center rounded-lg border border-[#dfe6e1] bg-[#f8faf8] text-[11px] text-[#7e8b87] sm:h-[380px]">
        Loading map…
      </div>
    </section>
  ),
});

type View = "today" | "compare" | "library" | "impact" | "community" | "settings";
type SettingsTab = "profile" | "alerts" | "privacy";
type GuideFilter = "all" | "indoor" | "low_cost" | "family";

const copy = {
  en: {
    today: "Today",
    compare: "Compare",
    library: "Hack library",
    impact: "Your impact",
    community: "Community",
    settings: "Settings",
    greeting: "A clearer day starts with one small choice.",
    doNow: "DO THIS NOW",
    plan: "Today's plan",
    budget: "Smog budget",
    remaining: "estimated room left today",
    outOf: "remaining of reference",
    budgetReference: "Illustrative one-person planning reference",
    budgetUnavailable: "PM2.5 unavailable; estimate cannot be calculated",
    budgetAssumptions:
      "Modeled estimate against a 100 µg·h/m³ reference (1 hour outdoors at current PM2.5). Only logged plan actions credit savings; not a health limit or personal dose measurement.",
    budgetBaseline: "Estimated starting burden",
    budgetAfterActions: "After logged actions",
    budgetExplainTitle: "How the Smog Budget estimate works",
    budgetExplainItems: [
      "What it represents: an illustrative daily planning meter comparing modeled outdoor exposure against a 100 µg·h/m³ reference scale.",
      "Reference & starting burden: calculated as current outdoor PM2.5 × 1 assumed outdoor hour for one person.",
      "How actions affect it: marking plan actions complete subtracts only their documented modeled exposure savings (no duplicate credits).",
      "Limitations: this is a planning estimate, not a medical threshold, air quality standard, or measured personal dose.",
    ],
    status: "Air quality",
    updated: "Updated",
    forecast: "A better window",
    ventilation: "Ventilate when outdoor PM₂.₅ is lower",
    morning: "Morning",
    afternoon: "Afternoon",
    evening: "Evening",
    done: "Mark done",
    completed: "Done",
    assumptions: "How this estimate works",
    noImpact: "No reliable estimate available",
    todayLabel: "TODAY",
    demo: "Demo data",
    loading: "Checking local air quality…",
    retry: "Try again",
    search: "Search practical guides",
    guides: "Practical ways to make your home healthier",
    exposure: "Estimated exposure avoided",
    co2: "Estimated CO₂ avoided",
    week: "Last 7 days",
    actions: "Actions completed",
    communityTitle: "Small changes, together",
    challenge: "Current challenge",
    participants: "Households taking part",
    communityActionsCount: "Community actions logged",
    saved: "Collective CO₂ avoided",
    noStats: "Community figures aren't connected yet.",
    joinChallenge: "Join challenge",
    joinedChallenge: "Joined challenge",
    shareCo2Action: "Contribute today's CO₂ action",
    sharedCo2Action: "Contributed today",
    signInToJoin: "Sign in in Settings to join and contribute",
    profile: "Your home profile",
    edit: "Edit profile",
    save: "Save profile",
    cancel: "Cancel",
    city: "City",
    home: "Home type",
    cooking: "Cooking fuel",
    commute: "Usual commute",
    family: "Household members",
    child: "Child",
    adult: "Adult",
    older: "Older adult",
    asthma: "Asthma / breathing sensitivity",
    add: "Add member",
    location: "Use device location",
    language: "Language",
    privacy: "Your household details stay private and are not shown to community members.",
    savedProfileCloud: "Profile saved to your account and cached on this device.",
    savedProfileLocal: "Saved on this device only (server storage not connected).",
    based: "Based on public outdoor readings, not a personal medical measurement.",
    filterAll: "All",
    filterIndoor: "Indoor air",
    filterLowCost: "Low cost",
    filterFamily: "Family",
    cost: "Cost",
    difficulty: "Difficulty",
    effective: "Evidence",
    open: "Open guide",
    close: "Close",
    noActions: "Your plan will appear when air-quality data is available.",
    noData: "Live air data isn't available right now.",
    retrying: "Refresh data",
    age: "Age group",
    cityPlaceholder: "e.g. Delhi",
    schedule: "24-hour outlook",
    offline: "Using your last saved plan",
    profileHelp: "A few details help tailor timing and household guidance.",
    alertBanner: "Outdoor AQI is above your local reminder threshold",
  },
  hi: {
    today: "आज",
    compare: "तुलना",
    library: "घरेलू सुझाव",
    impact: "आपका असर",
    community: "समुदाय",
    settings: "सेटिंग्स",
    greeting: "एक छोटा कदम दिन को बेहतर बना सकता है।",
    doNow: "अभी करें",
    plan: "आज की योजना",
    budget: "स्मॉग बजट",
    remaining: "आज का अनुमानित शेष",
    outOf: "संदर्भ का शेष",
    budgetReference: "एक व्यक्ति के लिए उदाहरणात्मक योजना-संदर्भ",
    budgetUnavailable: "PM2.5 उपलब्ध नहीं; अनुमान नहीं बन सका",
    budgetAssumptions:
      "100 µg·h/m³ संदर्भ पर मॉडल किया गया अनुमान (मौजूदा PM2.5 पर बाहर 1 घंटा)। केवल पूरे किए गए कदमों की अनुमानित बचत घटती है; यह स्वास्थ्य सीमा या व्यक्तिगत माप नहीं है।",
    budgetBaseline: "शुरुआती अनुमानित भार",
    budgetAfterActions: "कदमों के बाद अनुमान",
    budgetExplainTitle: "स्मॉग बजट अनुमान कैसे काम करता है",
    budgetExplainItems: [
      "यह क्या दर्शाता है: 100 µg·h/m³ संदर्भ पैमाने के मुकाबले मॉडल किए गए बाहरी संपर्क का दैनिक योजना संकेतक।",
      "संदर्भ और शुरुआती भार: मौजूदा बाहरी PM2.5 × एक व्यक्ति के बाहर 1 घंटे के आधार पर गणना।",
      "कदम कैसे असर करते हैं: पूरे किए गए कदम केवल अपनी दस्तावेज़ी अनुमानित बचत घटाते हैं (दोहरी गिनती नहीं होती)।",
      "सीमाएं: यह योजना के लिए अनुमान है, चिकित्सा सीमा या व्यक्तिगत खुराक का माप नहीं।",
    ],
    status: "वायु गुणवत्ता",
    updated: "अपडेट",
    forecast: "बेहतर समय",
    ventilation: "जब बाहर PM₂.₅ कम हो तब हवा आने दें",
    morning: "सुबह",
    afternoon: "दोपहर",
    evening: "शाम",
    done: "पूरा करें",
    completed: "पूरा",
    assumptions: "यह अनुमान कैसे बना",
    noImpact: "विश्वसनीय अनुमान उपलब्ध नहीं",
    todayLabel: "आज",
    demo: "डेमो डेटा",
    loading: "स्थानीय वायु गुणवत्ता देख रहे हैं…",
    retry: "फिर कोशिश करें",
    search: "उपयोगी सुझाव खोजें",
    guides: "घर की हवा बेहतर करने के तरीके",
    exposure: "अनुमानित कम हुआ संपर्क",
    co2: "अनुमानित CO₂ बचत",
    week: "पिछले 7 दिन",
    actions: "पूरे किए गए कदम",
    communityTitle: "छोटे कदम, साथ मिलकर",
    challenge: "वर्तमान चुनौती",
    participants: "भाग लेने वाले घर",
    communityActionsCount: "सामुदायिक कदम दर्ज",
    saved: "कुल CO₂ बचत",
    noStats: "समुदाय के आँकड़े अभी जुड़े नहीं हैं।",
    joinChallenge: "चुनौती से जुड़ें",
    joinedChallenge: "चुनौती में शामिल",
    shareCo2Action: "आज का CO₂ कदम साझा करें",
    sharedCo2Action: "आज साझा किया गया",
    signInToJoin: "जुड़ने के लिए सेटिंग्स में साइन इन करें",
    profile: "आपके घर की जानकारी",
    edit: "जानकारी बदलें",
    save: "सहेजें",
    cancel: "रद्द करें",
    city: "शहर",
    home: "घर का प्रकार",
    cooking: "खाना पकाने का ईंधन",
    commute: "आम यात्रा",
    family: "परिवार के सदस्य",
    child: "बच्चा",
    adult: "वयस्क",
    older: "वरिष्ठ नागरिक",
    asthma: "अस्थमा / सांस की संवेदनशीलता",
    add: "सदस्य जोड़ें",
    location: "डिवाइस लोकेशन लें",
    language: "भाषा",
    privacy: "आपके घर की जानकारी निजी है और समुदाय में नहीं दिखाई जाती।",
    savedProfileCloud: "जानकारी आपके खाते में सहेजी गई और डिवाइस पर कैश की गई।",
    savedProfileLocal: "केवल इस डिवाइस पर सहेजी गई (सर्वर स्टोरेज जुड़ा नहीं है)।",
    based: "सार्वजनिक बाहरी माप पर आधारित, व्यक्तिगत चिकित्सा माप नहीं।",
    filterAll: "सभी",
    filterIndoor: "घर के अंदर",
    filterLowCost: "कम लागत",
    filterFamily: "परिवार",
    cost: "लागत",
    difficulty: "कठिनाई",
    effective: "साक्ष्य",
    open: "गाइड देखें",
    close: "बंद करें",
    noActions: "वायु गुणवत्ता डेटा उपलब्ध होने पर योजना दिखेगी।",
    noData: "अभी लाइव वायु डेटा उपलब्ध नहीं है।",
    retrying: "डेटा रीफ्रेश करें",
    age: "आयु वर्ग",
    cityPlaceholder: "जैसे दिल्ली",
    schedule: "24 घंटे का अनुमान",
    offline: "पिछली सहेजी योजना दिख रही है",
    profileHelp: "कुछ जानकारी से समय और सुझाव आपके घर के अनुसार बनेंगे।",
    alertBanner: "बाहरी AQI आपकी सेट की गई सीमा से अधिक है",
  },
};

type GuideItem = {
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
  icon: string;
  detail: string;
  detailHi: string;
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
    icon: "▧",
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
    icon: "⌂",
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
    icon: "↗",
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
    icon: "◉",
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
    icon: "✳",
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

function category(aqi: number | null, lang: Language) {
  if (aqi === null) return lang === "hi" ? "अनुपलब्ध" : "Unavailable";
  if (aqi <= 50) return lang === "hi" ? "अच्छा" : "Good";
  if (aqi <= 100) return lang === "hi" ? "मध्यम" : "Moderate";
  if (aqi <= 150) return lang === "hi" ? "संवेदनशील वर्ग के लिए अस्वस्थ" : "Sensitive groups";
  if (aqi <= 200) return lang === "hi" ? "अस्वस्थ" : "Unhealthy";
  if (aqi <= 300) return lang === "hi" ? "बहुत अस्वस्थ" : "Very unhealthy";
  return lang === "hi" ? "गंभीर" : "Severe";
}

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
  const [refreshTick, setRefreshTick] = useState(0);

  // Hack library search & filter
  const [query, setQuery] = useState("");
  const [guideFilter, setGuideFilter] = useState<GuideFilter>("all");
  const [activeGuide, setActiveGuide] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Smog budget expandable details
  const [budgetInfoOpen, setBudgetInfoOpen] = useState(false);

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

  const t = copy[profile.language];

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

  useEffect(() => {
    if (view !== "library") return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view]);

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
    async function load() {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch(`/api/aqi?lat=${profile.latitude}&lon=${profile.longitude}`, { cache: "no-store" });
        if (!res.ok) throw new Error("air data unavailable");
        const payload = await res.json();
        const data = (payload.data ?? payload) as AirQualityData;
        if (!ignore) {
          setAq(data);
          setOffline(false);
        }
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
        const planRes = await fetch("/api/plan", {
          method: "POST",
          headers,
          body: JSON.stringify({ profile, aqi: data, forecast: data.forecast, language: profile.language }),
        });
        if (!planRes.ok) throw new Error("plan unavailable");
        const planPayload = await planRes.json();
        const nextPlan = (planPayload.data ?? planPayload.plan ?? planPayload) as DailyPlan;
        if (!ignore && Array.isArray(nextPlan.routine)) {
          setPlan(nextPlan);
          localStorage.setItem("airnest-plan-v1", JSON.stringify(nextPlan));
        }
      } catch {
        if (!ignore) setError(true);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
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
    setTrendsLoading(true);
    fetch(`/api/aqi/trends?lat=${profile.latitude}&lon=${profile.longitude}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("trends unavailable");
        return res.json() as Promise<AirTrendData>;
      })
      .then((data) => {
        if (!ignore) setTrends(data);
      })
      .catch(() => {
        if (!ignore) {
          setTrends({ sourceStatus: "unavailable", currentTime: null, points: [], past24h: [], next48h: [] });
        }
      })
      .finally(() => {
        if (!ignore) setTrendsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [profileReady, profile.latitude, profile.longitude, refreshTick, trendsRefreshTick]);

  const fetchCityAq = useCallback(async (city: ComparedCity): Promise<[string, CityAqEntry]> => {
    try {
      const res = await fetch(`/api/aqi?lat=${city.latitude}&lon=${city.longitude}`, { cache: "no-store" });
      if (!res.ok) throw new Error("fetch failed");
      const payload = (await res.json()) as AirQualityData & { data?: AirQualityData };
      const data = payload.data ?? payload;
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
    Promise.allSettled(comparedCities.map((c) => fetchCityAq(c))).then((settled) => {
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
    const [id, entry] = await fetchCityAq(city);
    setComparedData((prev) => ({ ...prev, [id]: entry }));
  }

  const actions = plan?.routine ?? [];
  const completed = actions.filter((a) => a.completed).length;
  const totalExposure = actions.filter((a) => a.completed).reduce((n, a) => n + (a.impact.exposureSaved ?? 0), 0);
  const totalCo2 = actions.filter((a) => a.completed).reduce((n, a) => n + (a.impact.co2SavedKg ?? 0), 0);

  // All Smog Budget math stays in calculateSmogBudget inside src/lib/impact/engine.ts
  const smogBudget = aq?.pm2_5 != null ? calculateSmogBudget(aq.pm2_5, actions) : plan?.smogBudget ?? null;
  const remaining = smogBudget?.remainingPercent ?? null;
  const primary = actions.find((a) => !a.completed && a.primary) ?? actions.find((a) => !a.completed);

  const matchingGuides = useMemo(
    () =>
      guides.filter((g) => {
        const matchesFilter = guideFilter === "all" || g.categories.includes(guideFilter);
        const haystack = `${g.title} ${g.hi} ${g.tag} ${g.tagHi} ${g.detail} ${g.detailHi}`.toLowerCase();
        return matchesFilter && haystack.includes(query.toLowerCase().trim());
      }),
    [query, guideFilter]
  );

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

  const menu: { id: View; icon: string }[] = [
    { id: "today", icon: "◷" },
    { id: "compare", icon: "⇄" },
    { id: "library", icon: "⌂" },
    { id: "impact", icon: "↗" },
    { id: "community", icon: "♧" },
    { id: "settings", icon: "⚙" },
  ];
  const navLabel = (id: View) => t[id];
  const shortTime = (value: string | null | undefined) =>
    clientNow && value
      ? new Intl.DateTimeFormat(profile.language === "hi" ? "hi-IN" : "en-IN", {
          hour: "numeric",
          minute: "2-digit",
        }).format(new Date(value))
      : "—";

  const guideCounts = {
    all: guides.length,
    indoor: guides.filter((g) => g.categories.includes("indoor")).length,
    low_cost: guides.filter((g) => g.categories.includes("low_cost")).length,
    family: guides.filter((g) => g.categories.includes("family")).length,
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#today" aria-label="AirNest home" onClick={() => setView("today")}>
          <span className="brand-mark">
            a<span>˙</span>
          </span>
          <span>
            airnest<small>HOME AIR, MADE SIMPLE</small>
          </span>
        </a>
        <div className="nav-caption">YOUR HOME</div>
        <nav aria-label="Main navigation">
          {menu.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setView(item.id);
                setActiveGuide(null);
              }}
              className={`nav-item ${view === item.id ? "selected" : ""}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {navLabel(item.id)}
              {item.id === "today" && <i className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-tip">
            <span>✳</span>
            <strong>A little breathing room.</strong>
            <p>Small, steady changes can make home routines feel more manageable.</p>
          </div>
          <button
            className="profile-chip"
            onClick={() => {
              setView("settings");
              setSettingsTab("profile");
              setEditing(true);
            }}
          >
            <span className="avatar">{profile.city.slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>{profile.city}</strong>
              <small>
                {profile.members.length} {profile.members.length === 1 ? "member" : "members"}
              </small>
            </span>
            <span className="chevron">⌄</span>
          </button>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>AirNest</span>
            <b>/</b>
            <strong>{navLabel(view)}</strong>
          </div>
          <div className="top-tools">
            <LocationSwitcher
              city={profile.city}
              language={profile.language}
              onSelectLocation={(loc) => {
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
              }}
            />
            <button
              className="icon-button"
              aria-label="Edit household profile"
              onClick={() => {
                setView("settings");
                setSettingsTab("profile");
                setEditing(true);
              }}
            >
              ⌘
            </button>
            <button
              className="language-button"
              aria-label="Toggle language"
              onClick={() => {
                const nextLang: Language = profile.language === "en" ? "hi" : "en";
                const updated = { ...profile, language: nextLang };
                setProfile(updated);
                localStorage.setItem("airnest-profile-v1", JSON.stringify(updated));
              }}
            >
              {profile.language === "en" ? "EN" : "हि"}
              <span>⌄</span>
            </button>
          </div>
        </header>

        <div className="content-wrap">
          {view === "today" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">
                    {clientNow
                      ? new Intl.DateTimeFormat(profile.language === "hi" ? "hi-IN" : "en-IN", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                        })
                          .format(clientNow)
                          .toUpperCase()
                      : t.todayLabel}
                  </div>
                  <h1>
                    {profile.language === "en"
                      ? clientNow
                        ? `Good ${clientNow.getHours() < 12 ? "morning" : clientNow.getHours() < 18 ? "afternoon" : "evening"}, ${profile.name.split(" ")[0]}.`
                        : `Hello, ${profile.name.split(" ")[0]}.`
                      : `नमस्ते, ${profile.name.split(" ")[0]}.`}
                  </h1>
                  <p>{t.greeting}</p>
                </div>
                <button
                  className="text-button"
                  onClick={() => {
                    setView("settings");
                    setSettingsTab("profile");
                  }}
                >
                  ⌂ &nbsp;{t.edit}
                </button>
              </div>

              {!loading && (error || aq?.sourceStatus === "unavailable") && (
                <div className="notice notice-error">
                  <span>ⓘ</span>
                  <div>
                    <strong>{t.noData}</strong>
                    <p>{t.based}</p>
                  </div>
                  <button onClick={() => setRefreshTick((n) => n + 1)}>{t.retry}</button>
                </div>
              )}

              {offline && plan && (
                <div className="notice notice-offline">
                  <span>◌</span>
                  {t.offline}
                </div>
              )}

              {aq?.aqi != null && aq.aqi > aqiAlertThreshold && (
                <div className="notice notice-error">
                  <span>ⓘ</span>
                  <div>
                    <strong>
                      {t.alertBanner} ({aqiAlertThreshold} AQI)
                    </strong>
                    <p>
                      Current outdoor reading is {aq.aqi} AQI ({category(aq.aqi, profile.language)}).
                    </p>
                  </div>
                </div>
              )}

              <div className="hero-grid">
                <article className="aq-card">
                  <div className="aq-card-top">
                    <span className="eyebrow light">{t.status}</span>
                    <span className={`source-pill ${aq?.sourceStatus === "demo" || !aq ? "source-demo" : ""}`}>
                      <i />
                      {aq?.sourceStatus === "live"
                        ? "Live reading"
                        : aq?.sourceStatus === "cached"
                          ? "Cached reading"
                          : aq?.sourceStatus === "demo"
                            ? t.demo
                            : loading
                              ? t.loading
                              : "Unavailable"}
                    </span>
                  </div>
                  <div className="aq-main">
                    <div>
                      <div className="aq-number">{aq?.aqi ?? "—"}</div>
                      <div className="aq-category">{category(aq?.aqi ?? null, profile.language)}</div>
                    </div>
                    <div className="aq-orbit">
                      <div className="orbit-inner">
                        <span>PM₂.₅</span>
                        <b>{aq?.pm2_5 == null ? "—" : Math.round(aq.pm2_5)}</b>
                        <small>µg/m³</small>
                      </div>
                    </div>
                  </div>
                  <div className="aq-bottom">
                    <span>{aq?.observedAt ? `${t.updated} ${shortTime(aq.observedAt)}` : "No observation timestamp"}</span>
                    <span>{aq?.pm10 != null ? `PM₁₀ ${Math.round(aq.pm10)} µg/m³` : "Outdoor conditions"}</span>
                  </div>
                </article>

                <article className="budget-card">
                  <div className="card-kicker">
                    <span className="tiny-icon">◉</span>
                    {t.budget}
                    <button
                      className="more-button"
                      aria-label="Smog budget information"
                      aria-expanded={budgetInfoOpen}
                      onClick={() => setBudgetInfoOpen((open) => !open)}
                    >
                      ···
                    </button>
                  </div>
                  <div className="budget-body">
                    <div
                      className="budget-ring"
                      style={{ "--progress": `${(remaining ?? 0) * 3.6}deg` } as CSSProperties}
                    >
                      <div>
                        <strong>
                          {remaining ?? "—"}
                          {remaining != null && <small>%</small>}
                        </strong>
                        <span>{remaining == null ? "unavailable" : t.outOf}</span>
                      </div>
                    </div>
                    <div className="budget-copy">
                      <strong>{t.remaining}</strong>
                      <p>{t.budgetAssumptions}</p>
                      {smogBudget?.baselineExposure != null ? (
                        <>
                          <small>
                            {t.budgetBaseline}: {smogBudget.baselineExposure} µg·h/m³
                            {smogBudget.estimatedExposureAfterActions != null &&
                              smogBudget.estimatedExposureAfterActions !== smogBudget.baselineExposure &&
                              ` · ${t.budgetAfterActions}: ${smogBudget.estimatedExposureAfterActions} µg·h/m³`}
                          </small>
                        </>
                      ) : (
                        <small>{t.budgetUnavailable}</small>
                      )}
                      <button className="inline-link" onClick={() => setView("impact")}>
                        {t.assumptions} <span>↗</span>
                      </button>
                    </div>
                  </div>
                  {budgetInfoOpen && (
                    <div className="budget-details">
                      <strong>{t.budgetExplainTitle}</strong>
                      <ul>
                        {t.budgetExplainItems.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="budget-foot">
                    <span>
                      <i className="legend-dot teal" />
                      {t.budgetReference}: {smogBudget?.referenceExposure ?? 100} µg·h/m³
                    </span>
                    <span>
                      {completed}/{actions.length || 0} actions logged
                    </span>
                  </div>
                </article>
              </div>

              <div className="section-head">
                <div>
                  <div className="eyebrow">
                    {t.todayLabel} · {actions.length ? `${completed} / ${actions.length} COMPLETE` : "AIRNEST ROUTINE"}
                  </div>
                  <h2>{t.plan}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <PlanVoiceButton
                    city={profile.city}
                    aqi={aq?.aqi ?? null}
                    actions={actions}
                    language={profile.language}
                  />
                  <button className="view-all" onClick={() => setView("impact")}>
                    {profile.language === "hi" ? "असर देखें" : "See your impact"} <span>↗</span>
                  </button>
                </div>
              </div>

              {primary && (
                <article className="primary-card">
                  <div className="primary-icon">✳</div>
                  <div className="primary-content">
                    <span className="eyebrow">{t.doNow}</span>
                    <h3>{primary.title}</h3>
                    <p>{primary.instruction}</p>
                    <div className="primary-meta">
                      <span>◷ &nbsp;{primary.timing}</span>
                      {primary.impact.exposureSaved != null && (
                        <span>↘ &nbsp;~{primary.impact.exposureSaved} exposure points*</span>
                      )}
                    </div>
                  </div>
                  <button
                    className={`done-button ${primary.completed ? "is-done" : ""}`}
                    onClick={() => completeAction(primary)}
                    disabled={primary.completed}
                  >
                    {primary.completed ? `✓ ${t.completed}` : `${t.done}　→`}
                  </button>
                </article>
              )}

              {!primary && !loading && (
                <div className="empty-plan">
                  <span>☼</span>
                  <div>
                    <strong>{t.noActions}</strong>
                    <p>{t.based}</p>
                  </div>
                </div>
              )}

              <div className="routine-grid">
                {(["morning", "afternoon", "evening"] as const).map((period) => (
                  <div className="routine-column" key={period}>
                    <div className="routine-title">
                      <span className={`period-mark ${period}`}>
                        {period === "morning" ? "☼" : period === "afternoon" ? "◷" : "☾"}
                      </span>
                      <strong>{t[period]}</strong>
                      <span>{period === "morning" ? "07 — 11" : period === "afternoon" ? "11 — 17" : "17 — 22"}</span>
                    </div>
                    {actions
                      .filter((a) => a.period === period && a.id !== primary?.id)
                      .map((action) => (
                        <ActionRow key={action.id} action={action} t={t} onComplete={completeAction} />
                      ))}
                    {!actions.some((a) => a.period === period && a.id !== primary?.id) && (
                      <div className="routine-empty">
                        {loading ? t.loading : "A calmer routine is on the way."}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="forecast-strip">
                <div className="forecast-label">
                  <span className="forecast-icon">⌁</span>
                  <div>
                    <strong>{t.forecast}</strong>
                    <small>{t.ventilation}</small>
                  </div>
                </div>
                <div className="forecast-hours">
                  {(aq?.forecast?.points ?? []).slice(0, 4).map((point, i) => (
                    <div key={point.time}>
                      <small>{shortTime(point.time)}</small>
                      <strong>
                        {point.pm2_5 == null ? "—" : Math.round(point.pm2_5)}
                        <em> PM₂.₅</em>
                      </strong>
                      <i className={`mini-bar bar-${i}`} />
                    </div>
                  ))}
                  {!aq?.forecast?.points?.length && (
                    <span className="forecast-unavailable">Forecast unavailable from current source</span>
                  )}
                </div>
                <button aria-label="View forecast" className="forecast-next" onClick={() => setView("impact")}>
                  →
                </button>
              </div>
              <HealthGuidanceCard
                aqi={aq?.aqi ?? null}
                profile={profile}
                language={profile.language}
              />
              <p className="footnote">
                * Estimates are directional, based on the available readings and assumptions. They are not personal
                exposure measurements.
              </p>
            </>
          )}

          {view === "compare" && (
            <>
              <div className="page-heading simple-heading">
                <div>
                  <div className="eyebrow">
                    {profile.language === "hi" ? "शहर तुलना व मानचित्र" : "AIRNEST CITY EXPLORER"}
                  </div>
                  <h1>
                    {profile.language === "hi" ? "शहरों की वायु गुणवत्ता तुलना" : "Compare city air quality"}
                  </h1>
                  <p>
                    {profile.language === "hi"
                      ? "एक साथ कई शहरों के Open-Meteo माप देखें और तुलना करें।"
                      : "Check live Open-Meteo AQI, PM₂.₅, and PM₁₀ readings across up to three cities."}
                  </p>
                </div>
              </div>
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
                onSelectLocation={(loc) => {
                  setProfile((prev) => {
                    const next = { ...prev, ...loc };
                    try {
                      localStorage.setItem("airnest-profile-v1", JSON.stringify(next));
                      localStorage.setItem("airnest-location-v1", JSON.stringify(loc));
                    } catch {
                      // Ignore storage quota errors.
                    }
                    return next;
                  });
                }}
                language={profile.language}
              />
            </>
          )}

          {view === "library" && (
            <>
              <div className="page-heading simple-heading">
                <div>
                  <div className="eyebrow">AIRNEST FIELD NOTES</div>
                  <h1>{t.guides}</h1>
                  <p>Practical, cautious advice for indoor air—without miracle claims.</p>
                </div>
              </div>
              <div className="search-box">
                <span>⌕</span>
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.search}
                  aria-label={t.search}
                />
                <kbd onClick={() => searchInputRef.current?.focus()}>⌘ K</kbd>
              </div>
              <div className="guide-filter" role="tablist" aria-label="Filter guides">
                <button
                  className={guideFilter === "all" ? "filter-active" : ""}
                  onClick={() => setGuideFilter("all")}
                >
                  {t.filterAll} <span>0{guideCounts.all}</span>
                </button>
                <button
                  className={guideFilter === "indoor" ? "filter-active" : ""}
                  onClick={() => setGuideFilter("indoor")}
                >
                  {t.filterIndoor} <span>0{guideCounts.indoor}</span>
                </button>
                <button
                  className={guideFilter === "low_cost" ? "filter-active" : ""}
                  onClick={() => setGuideFilter("low_cost")}
                >
                  {t.filterLowCost} <span>0{guideCounts.low_cost}</span>
                </button>
                <button
                  className={guideFilter === "family" ? "filter-active" : ""}
                  onClick={() => setGuideFilter("family")}
                >
                  {t.filterFamily} <span>0{guideCounts.family}</span>
                </button>
              </div>
              {matchingGuides.length === 0 ? (
                <div className="empty-plan">
                  <span>⌕</span>
                  <div>
                    <strong>No guides match &ldquo;{query}&rdquo;.</strong>
                    <p>Try clearing the search or switching filters.</p>
                  </div>
                </div>
              ) : (
                <div className="guide-grid">
                  {matchingGuides.map((g, i) => (
                    <article className="guide-card" key={g.id}>
                      <div className={`guide-art art-${i % 5}`}>
                        <span>{g.icon}</span>
                        <small>{profile.language === "hi" ? g.tagHi : g.tag}</small>
                        <i>{g.id === "filter" ? "▧" : g.id === "plants" ? "✳" : g.id === "seal" ? "⌂" : "⌁"}</i>
                      </div>
                      <div className="guide-body">
                        <div className="guide-tags">
                          <span>{profile.language === "hi" ? g.costHi : g.cost}</span>
                          <span>{profile.language === "hi" ? g.difficultyHi : g.difficulty}</span>
                        </div>
                        <h3>{profile.language === "hi" ? g.hi : g.title}</h3>
                        <p>{profile.language === "hi" ? g.detailHi : g.detail}</p>
                        <div className="guide-foot">
                          <span>
                            {t.effective}: {profile.language === "hi" ? g.evidenceHi : g.evidence}
                          </span>
                          <button onClick={() => setActiveGuide(activeGuide === g.id ? null : g.id)}>
                            {activeGuide === g.id ? t.close : t.open} <b>↗</b>
                          </button>
                        </div>
                      </div>
                      {activeGuide === g.id && (
                        <div className="guide-expanded">
                          {profile.language === "hi" ? g.detailHi : g.detail}
                          <p>
                            Sources and effectiveness vary by product, room size, ventilation and use. Follow
                            manufacturer instructions.
                          </p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {view === "impact" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">YOUR WEEK, IN CONTEXT</div>
                  <h1>{t.impact}</h1>
                  <p>Every number is a modeled estimate from actions you marked complete.</p>
                </div>
                <span className="week-select">{t.week}</span>
              </div>
              <div className="impact-summary">
                <article className="impact-metric">
                  <span>◉</span>
                  <small>{t.exposure}</small>
                  <strong>
                    {weeklyExposureTotal ? `~${weeklyExposureTotal}` : "—"}
                    <em> points</em>
                  </strong>
                  <p>
                    {weeklyExposureTotal
                      ? history.length > 0
                        ? "From logged account history"
                        : "From completed plan actions today"
                      : "Complete an action to begin tracking"}
                  </p>
                </article>
                <article className="impact-metric">
                  <span>↗</span>
                  <small>{t.co2}</small>
                  <strong>
                    {weeklyCo2Total ? `~${weeklyCo2Total.toFixed(1)}` : "—"}
                    <em> kg</em>
                  </strong>
                  <p>Only calculated when an action supports it</p>
                </article>
                <article className="impact-metric">
                  <span>✓</span>
                  <small>{t.actions}</small>
                  <strong>
                    {completed}
                    <em> / {actions.length || 0}</em>
                  </strong>
                  <p>Since today&apos;s plan was generated</p>
                </article>
              </div>
              <article className="chart-card">
                <div className="chart-heading">
                  <div>
                    <h2>A little progress, day by day</h2>
                    <p>Estimated action impact · last 7 days</p>
                  </div>
                  <span className="chart-legend">
                    <i /> Exposure avoided
                  </span>
                </div>
                <div className="chart-area">
                  <div className="chart-y">
                    <span>100</span>
                    <span>75</span>
                    <span>50</span>
                    <span>25</span>
                    <span>0</span>
                  </div>
                  <div className="chart-plot">
                    <div className="chart-lines">
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="chart-columns">
                      {weeklyChart.map((d) => (
                        <div key={d.dateKey} title={`${d.dateKey}: ${d.exposure} pts`}>
                          <span style={{ height: `${d.exposure > 0 ? Math.min(88, 18 + d.exposure * 0.9) : 0}%` }} />
                          <small>{d.label}</small>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="chart-note">
                  {authUser
                    ? "Showing up to 7 days of completed actions saved to your AirNest account."
                    : "Only today's completed actions are stored on this device. Sign in under Settings to persist 7-day trends."}
                </p>
              </article>
              <AirTrendChart
                trends={trends}
                loading={trendsLoading}
                onRetry={() => setTrendsRefreshTick((n) => n + 1)}
                currentPm25={aq?.pm2_5 ?? null}
                smogBudget={smogBudget}
                language={profile.language}
              />
              <article className="assumption-card">
                <div className="assumption-symbol">ⓘ</div>
                <div>
                  <h3>{t.assumptions}</h3>
                  <p>
                    Exposure estimates reflect action-specific assumptions and outdoor PM₂.₅ readings. Household
                    ventilation, room conditions and individual activity vary. CO₂ estimates are shown only when the
                    engine has a documented emissions factor.
                  </p>
                </div>
              </article>
            </>
          )}

          {view === "community" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">BETTER AIR IS A SHARED HABIT</div>
                  <h1>{t.communityTitle}</h1>
                  <p>Community numbers appear only when shared, anonymous aggregates are available.</p>
                </div>
                <span className="privacy-badge">⌑ &nbsp;Private by design</span>
              </div>
              <div className="community-hero">
                <div className="community-copy">
                  <span className="eyebrow light">
                    {community?.name ? community.name.toUpperCase() : "COLLECTIVE ACTION"}
                  </span>
                  <h2>{community?.challenge || "No active challenge connected"}</h2>
                  <p>
                    {community?.source === "live"
                      ? "Live anonymous community totals from verified household actions."
                      : community?.message || "Connect Supabase and apply community.sql to enable live challenges."}
                  </p>
                  {community?.source === "live" && community.id && (
                    <div className="community-actions">
                      {accessToken ? (
                        <>
                          <button
                            className="community-btn"
                            disabled={communityBusy || community.joined}
                            onClick={() => handleCommunityAction("join")}
                          >
                            {community.joined ? `✓ ${t.joinedChallenge}` : t.joinChallenge}
                          </button>
                          {community.joined && co2EligibleCompletedAction && (
                            <button
                              className="community-btn community-btn-secondary"
                              disabled={
                                communityBusy ||
                                Boolean(community.contributedActionIds?.includes(co2EligibleCompletedAction.id))
                              }
                              onClick={() =>
                                handleCommunityAction("complete_action", co2EligibleCompletedAction.id)
                              }
                            >
                              {community.contributedActionIds?.includes(co2EligibleCompletedAction.id)
                                ? `✓ ${t.sharedCo2Action}`
                                : `${t.shareCo2Action} (+${co2EligibleCompletedAction.impact.co2SavedKg} kg)`}
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          className="community-btn"
                          onClick={() => {
                            setView("settings");
                            setSettingsTab("profile");
                          }}
                        >
                          {t.signInToJoin} →
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="community-art">
                  <span className="sun">☼</span>
                  <span className="hill hill-one" />
                  <span className="hill hill-two" />
                  <span className="house">⌂</span>
                </div>
              </div>

              {communityFeedback && (
                <div className={`community-feedback ${communityFeedback.isError ? "is-error" : ""}`}>
                  {communityFeedback.text}
                </div>
              )}

              <div className="impact-summary community-stats">
                <article className="impact-metric">
                  <span>♧</span>
                  <small>{t.participants}</small>
                  <strong>{community?.participantCount ?? "—"}</strong>
                  <p>Anonymous aggregate only</p>
                </article>
                <article className="impact-metric">
                  <span>↗</span>
                  <small>{t.saved}</small>
                  <strong>
                    {community?.co2SavedKg != null ? `~${community.co2SavedKg.toFixed(1)}` : "—"}
                    <em> kg</em>
                  </strong>
                  <p>Server-verified aggregate, when available</p>
                </article>
                <article className="impact-metric">
                  <span>✓</span>
                  <small>{t.communityActionsCount}</small>
                  <strong>{community?.actionCount ?? "—"}</strong>
                  <p>{community?.joined ? "Your household is participating" : "No individual details shared"}</p>
                </article>
              </div>
              {(!community || community.source === "unavailable") && (
                <div className="notice notice-soft">
                  <span>ⓘ</span>
                  {community?.message || t.noStats}
                </div>
              )}
              <div className="privacy-callout">
                <span>⌑</span>
                <div>
                  <strong>Your family stays yours.</strong>
                  <p>
                    {t.privacy} No member ages, health details or household profile appear on this page.
                  </p>
                </div>
              </div>
            </>
          )}

          {view === "settings" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">PREFERENCES & HOUSEHOLD</div>
                  <h1>{t.profile}</h1>
                  <p>{t.profileHelp}</p>
                </div>
              </div>
              <div className="settings-layout">
                <div className="settings-nav">
                  <button
                    className={settingsTab === "profile" ? "settings-selected" : ""}
                    onClick={() => setSettingsTab("profile")}
                  >
                    ⌂ &nbsp; Household profile
                  </button>
                  <button
                    className={settingsTab === "alerts" ? "settings-selected" : ""}
                    onClick={() => setSettingsTab("alerts")}
                  >
                    ◉ &nbsp; Air alerts <span>Local threshold</span>
                  </button>
                  <button
                    className={settingsTab === "privacy" ? "settings-selected" : ""}
                    onClick={() => setSettingsTab("privacy")}
                  >
                    ♧ &nbsp; Privacy
                  </button>
                </div>

                <section className="settings-panel">
                  {settingsTab === "profile" && (
                    <>
                      <div className="panel-heading">
                        <div>
                          <h2>{t.profile}</h2>
                          <p>
                            {supabaseConfigured
                              ? authUser
                                ? `Signed in as ${authUser.email}. Profile changes persist to your account.`
                                : "Sign in below to persist your profile to the server, or save locally on this device."
                              : "Server storage is not configured. Changes are saved locally on this device only."}
                          </p>
                        </div>
                        <span className="secure-label">⌑ PRIVATE</span>
                      </div>

                      <div className="auth-box">
                        <div className="auth-box-head">
                          <strong>
                            {supabaseConfigured
                              ? authUser
                                ? "Cloud Sync Active"
                                : "Account Sync (Optional)"
                              : "Local-Only Storage"}
                          </strong>
                          <span>
                            {supabaseConfigured
                              ? authUser
                                ? authUser.email
                                : "Not signed in"
                              : "Supabase env vars not set"}
                          </span>
                        </div>
                        {supabaseConfigured ? (
                          authUser ? (
                            <div className="auth-switch">
                              <span>Your household profile and 7-day actions persist across sessions.</span>
                              <button type="button" onClick={handleSignOut}>
                                Sign out
                              </button>
                            </div>
                          ) : (
                            <>
                              <form className="auth-form" onSubmit={handleAuth}>
                                <input name="email" type="email" placeholder="you@example.com" required />
                                <input name="password" type="password" placeholder="Password (min 6 chars)" required minLength={6} />
                                <button type="submit" className="save-button" disabled={authBusy}>
                                  {authBusy ? "..." : authMode === "signin" ? "Sign in" : "Create account"}
                                </button>
                              </form>
                              <div className="auth-switch">
                                <span>
                                  {authMode === "signin" ? "New to AirNest?" : "Already have an account?"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAuthMode((m) => (m === "signin" ? "signup" : "signin"));
                                    setAuthError(null);
                                  }}
                                >
                                  {authMode === "signin" ? "Create an account" : "Sign in instead"}
                                </button>
                              </div>
                            </>
                          )
                        ) : (
                          <span style={{ fontSize: "9px", color: "#76857d" }}>
                            Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable persistent cloud profiles and live community challenges.
                          </span>
                        )}
                        {authError && (
                          <small role="alert" className="form-error">
                            {authError}
                          </small>
                        )}
                        {authNotice && <small className="form-note">{authNotice}</small>}
                      </div>

                      {editing ? (
                        <form onSubmit={saveProfile} className="profile-form">
                          <label>
                            {t.city}
                            <div className="input-with-action">
                              <input
                                name="city"
                                key={profile.city}
                                defaultValue={profile.city}
                                placeholder={t.cityPlaceholder}
                                required
                              />
                              <button type="button" onClick={locate}>
                                {t.location}
                              </button>
                            </div>
                            {locationError && (
                              <small role="alert" className="form-error">
                                {locationError}
                              </small>
                            )}
                            {locationNote && <small className="form-note">{locationNote}</small>}
                          </label>
                          <div className="form-row">
                            <label>
                              {t.home}
                              <select name="house" key={profile.houseType} defaultValue={profile.houseType}>
                                <option value="apartment">Apartment</option>
                                <option value="independent">Independent home</option>
                                <option value="shared">Shared housing</option>
                              </select>
                            </label>
                            <label>
                              {t.cooking}
                              <select name="fuel" key={profile.cookingFuel} defaultValue={profile.cookingFuel}>
                                <option value="lpg">LPG</option>
                                <option value="induction">Induction</option>
                                <option value="biomass">Biomass</option>
                                <option value="other">Other</option>
                              </select>
                            </label>
                          </div>
                          <label>
                            {t.commute}
                            <select name="commute" key={profile.commuteMode} defaultValue={profile.commuteMode}>
                              <option value="metro">Metro</option>
                              <option value="bus">Bus</option>
                              <option value="car">Car</option>
                              <option value="walk">Walk / cycle</option>
                              <option value="mixed">Mixed</option>
                            </select>
                          </label>
                          <div className="member-heading">
                            <div>
                              <strong>{t.family}</strong>
                              <small>Age group and optional sensitivity only</small>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (profile.members.length >= 8) return;
                                setProfile((p) => ({
                                  ...p,
                                  members: [
                                    ...p.members,
                                    { id: `member-${Date.now()}-${p.members.length}`, ageGroup: "adult", vulnerabilities: [] },
                                  ],
                                }));
                              }}
                            >
                              {t.add} +
                            </button>
                          </div>
                          {profile.members.map((member, i) => (
                            <div className="member-row" key={member.id}>
                              <span className="member-avatar">{i + 1}</span>
                              <select name={`age-${member.id}`} defaultValue={member.ageGroup}>
                                <option value="child">{t.child}</option>
                                <option value="adult">{t.adult}</option>
                                <option value="older_adult">{t.older}</option>
                              </select>
                              <label className="check-label">
                                <input
                                  type="checkbox"
                                  name={`asthma-${member.id}`}
                                  defaultChecked={member.vulnerabilities.includes("asthma")}
                                />
                                <span>{t.asthma}</span>
                              </label>
                              <button
                                type="button"
                                className="remove-member"
                                aria-label="Remove member"
                                onClick={() => {
                                  if (profile.members.length > 1) {
                                    setProfile((p) => ({
                                      ...p,
                                      members: p.members.filter((m) => m.id !== member.id),
                                    }));
                                  }
                                }}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                          <label>
                            {t.language}
                            <select name="language" key={profile.language} defaultValue={profile.language}>
                              <option value="en">English</option>
                              <option value="hi">हिन्दी</option>
                            </select>
                          </label>
                          <p className="privacy-note">⌑ &nbsp;{t.privacy}</p>
                          {profileSaveError && (
                            <small role="alert" className="form-error">
                              {profileSaveError}
                            </small>
                          )}
                          <div className="form-actions">
                            <button
                              type="button"
                              className="cancel-button"
                              onClick={() => {
                                if (editSnapshot) setProfile(editSnapshot);
                                setEditSnapshot(null);
                                setLocationError(null);
                                setLocationNote(null);
                                setProfileSaveError(null);
                                setEditing(false);
                              }}
                            >
                              {t.cancel}
                            </button>
                            <button type="submit" className="save-button" disabled={savingProfile}>
                              {savingProfile ? "Saving..." : t.save} <span>→</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="saved-profile">
                          <div className="saved-icon">✓</div>
                          <h3>{profile.city} household</h3>
                          <p>
                            {profile.houseType} · {profile.cookingFuel} cooking · {profile.commuteMode} commute
                          </p>
                          <p>
                            {profile.members.length} household member{profile.members.length === 1 ? "" : "s"}
                          </p>
                          <button
                            className="save-button"
                            onClick={() => {
                              setEditSnapshot(profile);
                              setEditing(true);
                            }}
                          >
                            {t.edit} <span>→</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {settingsTab === "alerts" && (
                    <div className="settings-subcard">
                      <h3>Air quality reminder threshold</h3>
                      <p>
                        Show a subtle notice on the Today screen when outdoor US AQI rises above this value. Browser
                        push notifications are not enabled in this version.
                      </p>
                      <label className="profile-form" style={{ maxWidth: 260 }}>
                        <span>Alert threshold (US AQI)</span>
                        <select
                          value={aqiAlertThreshold}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            setAqiAlertThreshold(next);
                            localStorage.setItem("airnest-aqi-threshold-v1", String(next));
                            setSavedNotice(`Reminder threshold set to ${next} AQI on this device.`);
                            window.setTimeout(() => setSavedNotice(null), 2500);
                          }}
                        >
                          <option value={100}>100 · Moderate / Sensitive</option>
                          <option value={150}>150 · Unhealthy</option>
                          <option value={200}>200 · Very Unhealthy</option>
                          <option value={500}>Off</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {settingsTab === "privacy" && (
                    <div className="settings-subcard">
                      <h3>Privacy & data handling</h3>
                      <p>{t.privacy}</p>
                      <p>
                        <strong>On-device storage:</strong> Your household preferences and last cached daily plan are
                        stored in browser localStorage for offline access.
                      </p>
                      <p>
                        <strong>Cloud sync (when signed in):</strong> Your household profile and completed actions are
                        stored in your private Supabase rows protected by row-level security. Community aggregates only
                        expose anonymous participant counts, action counts, and total CO₂ savings.
                      </p>
                      {!resetConfirm ? (
                        <button
                          type="button"
                          className="danger-button"
                          onClick={() => setResetConfirm(true)}
                        >
                          Clear local device data
                        </button>
                      ) : (
                        <div className="form-actions" style={{ justifyContent: "flex-start" }}>
                          <button
                            type="button"
                            className="danger-button"
                            onClick={() => {
                              try {
                                localStorage.removeItem("airnest-profile-v1");
                                localStorage.removeItem("airnest-location-v1");
                                localStorage.removeItem("airnest-plan-v1");
                                localStorage.removeItem("airnest-aqi-threshold-v1");
                                localStorage.removeItem("airnest-compare-v1");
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
                            }}
                          >
                            Confirm clear local data
                          </button>
                          <button type="button" className="cancel-button" onClick={() => setResetConfirm(false)}>
                            {t.cancel}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {savedNotice && <div className="saved-toast">✓ &nbsp;{savedNotice}</div>}
                </section>
              </div>
            </>
          )}
        </div>
        <footer className="page-footer">
          <span>
            airnest <i>✳</i> <small>Made for a little more breathing room.</small>
          </span>
          <span>Outdoor estimates · Not medical advice</span>
        </footer>
      </section>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {menu.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setView(item.id);
              setActiveGuide(null);
            }}
            className={view === item.id ? "active" : ""}
          >
            <span>{item.icon}</span>
            <small>{navLabel(item.id)}</small>
          </button>
        ))}
      </nav>
    </main>
  );
}

function ActionRow({
  action,
  t,
  onComplete,
}: {
  action: ActionRecommendation;
  t: typeof copy.en;
  onComplete: (action: ActionRecommendation) => void;
}) {
  return (
    <article className={`routine-card ${action.completed ? "routine-complete" : ""}`}>
      <div className="routine-card-top">
        <span className="routine-time">{action.timing}</span>
        <span className="routine-status">{action.completed ? "✓" : "· · ·"}</span>
      </div>
      <h3>{action.title}</h3>
      <p>{action.instruction}</p>
      <div className="routine-card-bottom">
        <span>{action.impact.exposureSaved != null ? `↘ ${action.impact.exposureSaved} pts est.` : t.noImpact}</span>
        <button
          aria-label={action.completed ? t.completed : t.done}
          onClick={() => !action.completed && onComplete(action)}
          disabled={action.completed}
        >
          {action.completed ? "✓" : "+"}
        </button>
      </div>
      {action.assumptions.length > 0 && (
        <details>
          <summary>{t.assumptions}</summary>
          <p>{action.assumptions.join(" ")}</p>
        </details>
      )}
    </article>
  );
}
