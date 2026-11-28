"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { ActionRecommendation, AirQualityData, CommunityStats, DailyPlan, HouseholdProfile, Language } from "@/lib/types";
import { calculateSmogBudget } from "@/lib/impact/engine";

type View = "today" | "library" | "impact" | "community" | "settings";
const copy = {
  en: { today: "Today", library: "Hack library", impact: "Your impact", community: "Community", settings: "Settings", greeting: "A clearer day starts with one small choice.", doNow: "DO THIS NOW", plan: "Today's plan", budget: "Smog budget", remaining: "estimated room left today", outOf: "remaining of reference", budgetReference: "Illustrative one-person planning reference", budgetUnavailable: "PM2.5 unavailable; estimate cannot be calculated", budgetAssumptions: "Reference: 100 µg·h/m³. Assumes one person outdoors for one hour at the current PM2.5 reading. Only estimated exposure saved by actions you mark done is credited. This is not a health limit or measured personal exposure.", budgetBaseline: "Estimated starting burden", status: "Air quality", updated: "Updated", forecast: "A better window", ventilation: "Ventilate when outdoor PM₂.₅ is lower", morning: "Morning", afternoon: "Afternoon", evening: "Evening", done: "Mark done", completed: "Done", assumptions: "How this estimate works", noImpact: "No reliable estimate available", todayLabel: "TODAY", demo: "Demo data", loading: "Checking local air quality…", retry: "Try again", search: "Search practical guides", guides: "Practical ways to make your home healthier", exposure: "Estimated exposure avoided", co2: "Estimated CO₂ avoided", week: "This week", actions: "Actions completed", communityTitle: "Small changes, together", challenge: "Current challenge", participants: "Households taking part", saved: "Collective CO₂ avoided", noStats: "Community figures aren't connected yet.", profile: "Your home profile", edit: "Edit profile", save: "Save profile", cancel: "Cancel", city: "City", home: "Home type", cooking: "Cooking fuel", commute: "Usual commute", family: "Household members", child: "Child", adult: "Adult", older: "Older adult", asthma: "Asthma / breathing sensitivity", add: "Add member", location: "Use device location", language: "Language", privacy: "Your household details stay private and are not shown to community members.", savedProfile: "Profile saved on this device.", based: "Based on public outdoor readings, not a personal medical measurement.", filterAll: "All", cost: "Cost", difficulty: "Difficulty", effective: "Evidence", open: "Open guide", noActions: "Your plan will appear when air-quality data is available.", noData: "Live air data isn't available right now.", retrying: "Refresh data", age: "Age group", cityPlaceholder: "e.g. Delhi", schedule: "24-hour outlook", offline: "Using your last saved plan", profileHelp: "A few details help tailor timing and household guidance." },
  hi: { today: "आज", library: "घरेलू सुझाव", impact: "आपका असर", community: "समुदाय", settings: "सेटिंग्स", greeting: "एक छोटा कदम दिन को बेहतर बना सकता है।", doNow: "अभी करें", plan: "आज की योजना", budget: "स्मॉग बजट", remaining: "आज का अनुमानित शेष", outOf: "संदर्भ का शेष", budgetReference: "एक व्यक्ति के लिए उदाहरणात्मक योजना-संदर्भ", budgetUnavailable: "PM2.5 उपलब्ध नहीं; अनुमान नहीं बन सका", budgetAssumptions: "संदर्भ: 100 µg·h/m³। मौजूदा PM2.5 पर एक व्यक्ति के बाहर एक घंटे की मान्यता। केवल आपके पूरे किए बताए गए कदमों के अनुमानित बचाव घटते हैं। यह स्वास्थ्य-सुरक्षा सीमा या व्यक्तिगत माप नहीं है।", budgetBaseline: "शुरुआती अनुमानित भार", status: "वायु गुणवत्ता", updated: "अपडेट", forecast: "बेहतर समय", ventilation: "जब बाहर PM₂.₅ कम हो तब हवा आने दें", morning: "सुबह", afternoon: "दोपहर", evening: "शाम", done: "पूरा करें", completed: "पूरा", assumptions: "यह अनुमान कैसे बना", noImpact: "विश्वसनीय अनुमान उपलब्ध नहीं", todayLabel: "आज", demo: "डेमो डेटा", loading: "स्थानीय वायु गुणवत्ता देख रहे हैं…", retry: "फिर कोशिश करें", search: "उपयोगी सुझाव खोजें", guides: "घर की हवा बेहतर करने के तरीके", exposure: "अनुमानित कम हुआ संपर्क", co2: "अनुमानित CO₂ बचत", week: "इस सप्ताह", actions: "पूरे किए गए कदम", communityTitle: "छोटे कदम, साथ मिलकर", challenge: "वर्तमान चुनौती", participants: "भाग लेने वाले घर", saved: "कुल CO₂ बचत", noStats: "समुदाय के आँकड़े अभी जुड़े नहीं हैं।", profile: "आपके घर की जानकारी", edit: "जानकारी बदलें", save: "सहेजें", cancel: "रद्द करें", city: "शहर", home: "घर का प्रकार", cooking: "खाना पकाने का ईंधन", commute: "आम यात्रा", family: "परिवार के सदस्य", child: "बच्चा", adult: "वयस्क", older: "वरिष्ठ नागरिक", asthma: "अस्थमा / सांस की संवेदनशीलता", add: "सदस्य जोड़ें", location: "डिवाइस लोकेशन लें", language: "भाषा", privacy: "आपके घर की जानकारी निजी है और समुदाय में नहीं दिखाई जाती।", savedProfile: "जानकारी इस डिवाइस पर सहेजी गई।", based: "सार्वजनिक बाहरी माप पर आधारित, व्यक्तिगत चिकित्सा माप नहीं।", filterAll: "सभी", cost: "लागत", difficulty: "कठिनाई", effective: "साक्ष्य", open: "गाइड देखें", noActions: "वायु गुणवत्ता डेटा उपलब्ध होने पर योजना दिखेगी।", noData: "अभी लाइव वायु डेटा उपलब्ध नहीं है।", retrying: "डेटा रीफ्रेश करें", age: "आयु वर्ग", cityPlaceholder: "जैसे दिल्ली", schedule: "24 घंटे का अनुमान", offline: "पिछली सहेजी योजना दिख रही है", profileHelp: "कुछ जानकारी से समय और सुझाव आपके घर के अनुसार बनेंगे।" }
};

const guides = [
  { id: "filter", title: "Make a simple fan filter", hi: "पंखे से सरल फ़िल्टर बनाएं", tag: "DIY purifier", cost: "Low cost", difficulty: "Easy", evidence: "Evidence varies", icon: "▧", detail: "Use a correctly sized, high-efficiency HVAC filter with a compatible box fan. Keep the assembly stable, uncovered and away from curtains. This is not equivalent to a certified purifier; follow the fan maker's safety guidance." },
  { id: "seal", title: "Seal the gaps that matter", hi: "ज़रूरी दरारें बंद करें", tag: "Room sealing", cost: "Low cost", difficulty: "Easy", evidence: "Practical step", icon: "⌂", detail: "Close obvious gaps around doors and windows during high-pollution periods. Keep required ventilation and combustion-appliance safety clearances; never block exhaust vents." },
  { id: "ventilate", title: "Choose a cleaner time to ventilate", hi: "हवा आने का साफ़ समय चुनें", tag: "Ventilation", cost: "Free", difficulty: "Easy", evidence: "Use live readings", icon: "↗", detail: "Compare outdoor PM₂.₅ readings across the day. Briefly ventilate when readings are lower, if available, and close windows when outdoor air worsens." },
  { id: "mask", title: "Check the fit of your mask", hi: "मास्क की फिट जांचें", tag: "Mask fit", cost: "Varies", difficulty: "Easy", evidence: "Fit is essential", icon: "◉", detail: "A well-fitting, certified respirator can reduce particle exposure. Check for gaps around the nose and cheeks; facial hair can interfere with the seal. Masks do not remove gases." },
  { id: "plants", title: "Indoor plants: what they can and can't do", hi: "घर के पौधे: क्या कर सकते हैं", tag: "Myths vs facts", cost: "Varies", difficulty: "Easy", evidence: "Not an air filter", icon: "✳", detail: "A few houseplants do not meaningfully clean room air at normal home ventilation rates. Avoid relying on plants in place of source control or filtration." }
];

const defaultProfile: HouseholdProfile = { id: "local-household", name: "My household", city: "Delhi", latitude: 28.6139, longitude: 77.209, houseType: "apartment", cookingFuel: "lpg", commuteMode: "metro", language: "en", members: [{ id: "member-1", ageGroup: "child", vulnerabilities: [] }] };

function category(aqi: number | null) { if (aqi === null) return "Unavailable"; if (aqi <= 50) return "Good"; if (aqi <= 100) return "Moderate"; if (aqi <= 150) return "Sensitive groups"; if (aqi <= 200) return "Unhealthy"; if (aqi <= 300) return "Very unhealthy"; return "Severe"; }

export default function Home() {
  const [profile, setProfile] = useState<HouseholdProfile>(defaultProfile);
  const [profileReady, setProfileReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<View>("today");
  const [aq, setAq] = useState<AirQualityData | null>(null);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [community, setCommunity] = useState<CommunityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [activeGuide, setActiveGuide] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const [memberCount, setMemberCount] = useState(1);
  const [offline, setOffline] = useState(false);
  const t = copy[profile.language];

  useEffect(() => {
    try {
      const saved = localStorage.getItem("airnest-profile-v1");
      if (saved) { const p = JSON.parse(saved) as HouseholdProfile; setProfile(p); setMemberCount(p.members?.length || 1); }
      else { setProfile(current => ({ ...current, id: crypto.randomUUID() })); setEditing(true); }
      const lastPlan = localStorage.getItem("airnest-plan-v1");
      if (lastPlan) { setPlan(JSON.parse(lastPlan) as DailyPlan); setOffline(true); }
    } catch { setEditing(true); }
    setProfileReady(true);
  }, []);

  useEffect(() => {
    if (!profileReady) return;
    let ignore = false;
    async function load() {
      setLoading(true); setError(false);
      try {
        const res = await fetch(`/api/aqi?lat=${profile.latitude}&lon=${profile.longitude}`, { cache: "no-store" });
        if (!res.ok) throw new Error("air data unavailable");
        const payload = await res.json();
        const data = (payload.data ?? payload) as AirQualityData;
        if (!ignore) { setAq(data); setOffline(false); }
        const planRes = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile, aqi: data, forecast: data.forecast, language: profile.language }) });
        if (!planRes.ok) throw new Error("plan unavailable");
        const planPayload = await planRes.json();
        const nextPlan = (planPayload.data ?? planPayload.plan ?? planPayload) as DailyPlan;
        if (!ignore && Array.isArray(nextPlan.routine)) { setPlan(nextPlan); localStorage.setItem("airnest-plan-v1", JSON.stringify(nextPlan)); }
      } catch {
        if (!ignore) setError(true);
      } finally { if (!ignore) setLoading(false); }
    }
    load();
    return () => { ignore = true; };
  }, [profileReady, profile.latitude, profile.longitude, profile.language]);

  useEffect(() => { if (view !== "community") return; fetch("/api/community").then(r => r.ok ? r.json() : null).then(d => setCommunity(d?.data ?? d ?? null)).catch(() => setCommunity(null)); }, [view]);

  const actions = plan?.routine ?? [];
  const completed = actions.filter(a => a.completed).length;
  const totalExposure = actions.filter(a => a.completed).reduce((n, a) => n + (a.impact.exposureSaved ?? 0), 0);
  const totalCo2 = actions.filter(a => a.completed).reduce((n, a) => n + (a.impact.co2SavedKg ?? 0), 0);
  const smogBudget = aq?.pm2_5 != null ? calculateSmogBudget(aq.pm2_5, actions) : plan?.smogBudget ?? null;
  const remaining = smogBudget?.remainingPercent ?? null;
  const primary = actions.find(a => !a.completed && a.primary) ?? actions.find(a => !a.completed);
  const matchingGuides = useMemo(() => guides.filter(g => `${g.title} ${g.tag} ${g.detail}`.toLowerCase().includes(query.toLowerCase())), [query]);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const typedCity = String(form.get("city") || "").trim();
    let location = { city: typedCity || profile.city, latitude: profile.latitude, longitude: profile.longitude };
    if (typedCity && typedCity.toLocaleLowerCase() !== profile.city.toLocaleLowerCase()) {
      setLocationError(false);
      try {
        const response = await fetch(`/api/geocode?name=${encodeURIComponent(typedCity)}`);
        if (!response.ok) throw new Error("Location lookup failed");
        const result = await response.json() as { name: string; country?: string; latitude: number; longitude: number };
        location = { city: result.country ? `${result.name}, ${result.country}` : result.name, latitude: result.latitude, longitude: result.longitude };
      } catch {
        setLocationError(true);
        return;
      }
    }
    const members = profile.members.slice(0, memberCount).map((m, i) => ({ ...m, id: m.id || `member-${i + 1}`, ageGroup: (form.get(`age-${i}`) as HouseholdProfile["members"][number]["ageGroup"]) || "adult", vulnerabilities: form.get(`asthma-${i}`) ? ["asthma" as const] : [] }));
    const updated = { ...profile, ...location, houseType: String(form.get("house")) as HouseholdProfile["houseType"], cookingFuel: String(form.get("fuel")) as HouseholdProfile["cookingFuel"], commuteMode: String(form.get("commute")) as HouseholdProfile["commuteMode"], members, language: String(form.get("language")) as Language };
    setProfile(updated); localStorage.setItem("airnest-profile-v1", JSON.stringify(updated));
    fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(updated) }).catch(() => {});
    setEditing(false); setSavedMessage(true); window.setTimeout(() => setSavedMessage(false), 3000);
  }

  async function completeAction(action: ActionRecommendation) {
    const nextActions = plan?.routine.map(a => a.id === action.id ? { ...a, completed: true } : a) ?? [];
    const budgetPm25 = aq?.pm2_5 ?? plan?.smogBudget.baselineExposure ?? null;
    const updated = plan ? { ...plan, routine: nextActions, smogBudget: calculateSmogBudget(budgetPm25, nextActions) } : null;
    if (updated) { setPlan(updated); localStorage.setItem("airnest-plan-v1", JSON.stringify(updated)); }
    try { await fetch("/api/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actionId: action.id, profileId: profile.id }) }); } catch { /* Local completion remains available offline. */ }
  }

  async function locate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(pos => setProfile(p => ({ ...p, latitude: pos.coords.latitude, longitude: pos.coords.longitude })), () => setError(true), { timeout: 8000 });
  }

  const menu: { id: View; icon: string }[] = [{ id: "today", icon: "◷" }, { id: "library", icon: "⌂" }, { id: "impact", icon: "↗" }, { id: "community", icon: "♧" }, { id: "settings", icon: "⚙" }];
  const navLabel = (id: View) => t[id];
  const shortTime = (value: string | null | undefined) => value ? new Intl.DateTimeFormat(profile.language === "hi" ? "hi-IN" : "en-IN", { hour: "numeric", minute: "2-digit" }).format(new Date(value)) : "—";

  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#today" aria-label="AirNest home"><span className="brand-mark">a<span>˙</span></span><span>airnest<small>HOME AIR, MADE SIMPLE</small></span></a>
      <div className="nav-caption">YOUR HOME</div>
      <nav aria-label="Main navigation">{menu.map(item => <button key={item.id} onClick={() => { setView(item.id); setActiveGuide(null); }} className={`nav-item ${view === item.id ? "selected" : ""}`}><span className="nav-icon">{item.icon}</span>{navLabel(item.id)}{item.id === "today" && <i className="nav-dot" />}</button>)}</nav>
      <div className="sidebar-bottom"><div className="side-tip"><span>✳</span><strong>A little breathing room.</strong><p>Small, steady changes can make home routines feel more manageable.</p></div><button className="profile-chip" onClick={() => { setView("settings"); setEditing(true); }}><span className="avatar">{profile.city.slice(0, 1).toUpperCase()}</span><span><strong>{profile.city}</strong><small>{profile.members.length} {profile.members.length === 1 ? "member" : "members"}</small></span><span className="chevron">⌄</span></button></div>
    </aside>

    <section className="main-column">
      <header className="topbar"><div className="breadcrumbs"><span>AirNest</span><b>/</b><strong>{navLabel(view)}</strong></div><div className="top-tools"><span className="location-tag"><i />{profile.city}</span><button className="icon-button" aria-label="Edit household profile" onClick={() => { setView("settings"); setEditing(true); }}>⌘</button><button className="language-button" onClick={() => setProfile(p => ({ ...p, language: p.language === "en" ? "hi" : "en" }))}>{profile.language === "en" ? "EN" : "हि"}<span>⌄</span></button></div></header>
      <div className="content-wrap">
        {view === "today" && <>
          <div className="page-heading"><div><div className="eyebrow">{new Intl.DateTimeFormat(profile.language === "hi" ? "hi-IN" : "en-IN", { weekday: "long", month: "long", day: "numeric" }).format(new Date()).toUpperCase()}</div><h1>{profile.language === "en" ? `Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${profile.name.split(" ")[0]}.` : `नमस्ते, ${profile.name.split(" ")[0]}.`}</h1><p>{t.greeting}</p></div><button className="text-button" onClick={() => setView("settings")}>⌂ &nbsp;{t.edit}</button></div>
          {(error && !aq) && <div className="notice notice-error"><span>ⓘ</span><div><strong>{t.noData}</strong><p>{t.based}</p></div><button onClick={() => { setProfileReady(false); setTimeout(() => setProfileReady(true), 20); }}>{t.retry}</button></div>}
          {offline && plan && <div className="notice notice-offline"><span>◌</span>{t.offline}</div>}
          <div className="hero-grid">
            <article className="aq-card"><div className="aq-card-top"><span className="eyebrow light">{t.status}</span><span className={`source-pill ${aq?.sourceStatus === "demo" || !aq ? "source-demo" : ""}`}><i />{aq?.sourceStatus === "live" ? "Live reading" : aq?.sourceStatus === "cached" ? "Cached reading" : aq?.sourceStatus === "demo" ? t.demo : loading ? t.loading : "Unavailable"}</span></div><div className="aq-main"><div><div className="aq-number">{aq?.aqi ?? "—"}</div><div className="aq-category">{aq?.aqi != null ? category(aq.aqi) : "Air data unavailable"}</div></div><div className="aq-orbit"><div className="orbit-inner"><span>PM₂.₅</span><b>{aq?.pm2_5 == null ? "—" : Math.round(aq.pm2_5)}</b><small>µg/m³</small></div></div></div><div className="aq-bottom"><span>{aq?.observedAt ? `${t.updated} ${shortTime(aq.observedAt)}` : "No observation timestamp"}</span><span>{aq?.pm10 != null ? `PM₁₀ ${Math.round(aq.pm10)} µg/m³` : "Outdoor conditions"}</span></div></article>
            <article className="budget-card"><div className="card-kicker"><span className="tiny-icon">◉</span>{t.budget}<button className="more-button" aria-label="Smog budget information">···</button></div><div className="budget-body"><div className="budget-ring" style={{ "--progress": `${(remaining ?? 0) * 3.6}deg` } as CSSProperties}><div><strong>{remaining ?? "—"}{remaining != null && <small>%</small>}</strong><span>{remaining == null ? "unavailable" : t.outOf}</span></div></div><div className="budget-copy"><strong>{t.remaining}</strong><p>{t.budgetAssumptions}</p><small>{smogBudget?.baselineExposure != null ? `${t.budgetBaseline}: ${smogBudget.baselineExposure} µg·h/m³` : t.budgetUnavailable}</small><button className="inline-link" onClick={() => setView("impact")}>{t.assumptions} <span>↗</span></button></div></div><div className="budget-foot"><span><i className="legend-dot teal" />{t.budgetReference}: {smogBudget?.referenceExposure ?? 100} µg·h/m³</span><span>{completed}/{actions.length || 0} actions logged</span></div></article>
          </div>
          <div className="section-head"><div><div className="eyebrow">{t.todayLabel} · {actions.length ? `${completed} / ${actions.length} COMPLETE` : "AIRNEST ROUTINE"}</div><h2>{t.plan}</h2></div><button className="view-all" onClick={() => setView("impact")}>See your impact <span>↗</span></button></div>
          {primary && <article className="primary-card"><div className="primary-icon">✳</div><div className="primary-content"><span className="eyebrow">{t.doNow}</span><h3>{primary.title}</h3><p>{primary.instruction}</p><div className="primary-meta"><span>◷ &nbsp;{primary.timing}</span>{primary.impact.exposureSaved != null && <span>↘ &nbsp;~{primary.impact.exposureSaved} exposure points*</span>}</div></div><button className={`done-button ${primary.completed ? "is-done" : ""}`} onClick={() => completeAction(primary)} disabled={primary.completed}>{primary.completed ? `✓ ${t.completed}` : `${t.done}　→`}</button></article>}
          {!primary && !loading && <div className="empty-plan"><span>☼</span><div><strong>{t.noActions}</strong><p>{t.based}</p></div></div>}
          <div className="routine-grid">{(["morning", "afternoon", "evening"] as const).map(period => <div className="routine-column" key={period}><div className="routine-title"><span className={`period-mark ${period}`}>{period === "morning" ? "☼" : period === "afternoon" ? "◷" : "☾"}</span><strong>{t[period]}</strong><span>{period === "morning" ? "07 — 11" : period === "afternoon" ? "11 — 17" : "17 — 22"}</span></div>{actions.filter(a => a.period === period && a.id !== primary?.id).map(action => <ActionRow key={action.id} action={action} t={t} onComplete={completeAction} />)}{!actions.some(a => a.period === period && a.id !== primary?.id) && <div className="routine-empty">{loading ? t.loading : "A calmer routine is on the way."}</div>}</div>)}</div>
          <div className="forecast-strip"><div className="forecast-label"><span className="forecast-icon">⌁</span><div><strong>{t.forecast}</strong><small>{t.ventilation}</small></div></div><div className="forecast-hours">{(aq?.forecast?.points ?? []).slice(0, 4).map((point, i) => <div key={point.time}><small>{shortTime(point.time)}</small><strong>{point.pm2_5 == null ? "—" : Math.round(point.pm2_5)}<em> PM₂.₅</em></strong><i className={`mini-bar bar-${i}`} /></div>)}{!aq?.forecast?.points?.length && <span className="forecast-unavailable">Forecast unavailable from current source</span>}</div><button aria-label="View forecast" className="forecast-next" onClick={() => setView("impact")}>→</button></div>
          <p className="footnote">* Estimates are directional, based on the available readings and assumptions. They are not personal exposure measurements.</p>
        </>}

        {view === "library" && <><div className="page-heading simple-heading"><div><div className="eyebrow">AIRNEST FIELD NOTES</div><h1>{t.guides}</h1><p>Practical, cautious advice for indoor air—without miracle claims.</p></div></div><div className="search-box"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} /><kbd>⌘ K</kbd></div><div className="guide-filter"><button className="filter-active">{t.filterAll} <span>05</span></button><button>Indoor air</button><button>Low cost</button><button>Family</button></div><div className="guide-grid">{matchingGuides.map((g, i) => <article className="guide-card" key={g.id}><div className={`guide-art art-${i}`}><span>{g.icon}</span><small>{g.tag}</small><i>{g.id === "filter" ? "▧" : g.id === "plants" ? "✳" : g.id === "seal" ? "⌂" : "⌁"}</i></div><div className="guide-body"><div className="guide-tags"><span>{g.cost}</span><span>{g.difficulty}</span></div><h3>{profile.language === "hi" ? g.hi : g.title}</h3><p>{g.detail}</p><div className="guide-foot"><span>Evidence: {g.evidence}</span><button onClick={() => setActiveGuide(activeGuide === g.id ? null : g.id)}>{activeGuide === g.id ? "Close" : t.open} <b>↗</b></button></div></div>{activeGuide === g.id && <div className="guide-expanded">{g.detail}<p>Sources and effectiveness vary by product, room size, ventilation and use. Follow manufacturer instructions.</p></div>}</article>)}</div></>}

        {view === "impact" && <><div className="page-heading"><div><div className="eyebrow">YOUR WEEK, IN CONTEXT</div><h1>{t.impact}</h1><p>Every number is an estimate from actions you marked complete.</p></div><span className="week-select">{t.week} <b>⌄</b></span></div><div className="impact-summary"><article className="impact-metric"><span>◉</span><small>{t.exposure}</small><strong>{totalExposure ? `~${totalExposure}` : "—"}<em> points</em></strong><p>{totalExposure ? "From completed plan actions" : "Complete an action to begin tracking"}</p></article><article className="impact-metric"><span>↗</span><small>{t.co2}</small><strong>{totalCo2 ? `~${totalCo2.toFixed(1)}` : "—"}<em> kg</em></strong><p>Only calculated when an action supports it</p></article><article className="impact-metric"><span>✓</span><small>{t.actions}</small><strong>{completed}<em> / {actions.length || 0}</em></strong><p>Since today's plan was generated</p></article></div><article className="chart-card"><div className="chart-heading"><div><h2>A little progress, day by day</h2><p>Estimated action impact · last 7 days</p></div><span className="chart-legend"><i /> Exposure avoided</span></div><div className="chart-area"><div className="chart-y"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><div className="chart-plot"><div className="chart-lines"><i /><i /><i /><i /><i /></div><div className="chart-columns">{["M","T","W","T","F","S","S"].map((d,i)=><div key={i}><span style={{ height: `${i === 6 && totalExposure ? Math.min(88, 22 + totalExposure * 2) : 0}%` }} /><small>{d}</small></div>)}</div></div></div><p className="chart-note">Only today’s completed actions are available on this device. Historic trends will appear as you use AirNest.</p></article><article className="assumption-card"><div className="assumption-symbol">ⓘ</div><div><h3>{t.assumptions}</h3><p>Exposure estimates reflect action-specific assumptions and outdoor PM₂.₅ readings. Household ventilation, room conditions and individual activity vary. CO₂ estimates are shown only when the engine has a documented emissions factor.</p></div></article></>}

        {view === "community" && <><div className="page-heading"><div><div className="eyebrow">BETTER AIR IS A SHARED HABIT</div><h1>{t.communityTitle}</h1><p>Community numbers appear only when shared, anonymous aggregates are available.</p></div><span className="privacy-badge">⌑ &nbsp;Private by design</span></div><div className="community-hero"><div className="community-copy"><span className="eyebrow light">COLLECTIVE ACTION</span><h2>{community?.challenge || "No active challenge yet"}</h2><p>{community?.source === "demo" ? "Illustrative demo figures—not live community participation." : "Join a local no-burn week when a community is connected."}</p></div><div className="community-art"><span className="sun">☼</span><span className="hill hill-one"/><span className="hill hill-two"/><span className="house">⌂</span></div></div><div className="impact-summary community-stats"><article className="impact-metric"><span>♧</span><small>{t.participants}</small><strong>{community?.participantCount ?? "—"}</strong><p>Anonymous aggregate only</p></article><article className="impact-metric"><span>↗</span><small>{t.saved}</small><strong>{community?.co2SavedKg != null ? `~${community.co2SavedKg}` : "—"}<em> kg</em></strong><p>Calculated aggregate, when available</p></article><article className="impact-metric"><span>✳</span><small>Challenge status</small><strong>{community?.challenge ? "Active" : "—"}</strong><p>No individual household details shared</p></article></div>{(!community || community.source === "unavailable") && <div className="notice notice-soft"><span>ⓘ</span>{t.noStats}</div>}<div className="privacy-callout"><span>⌑</span><div><strong>Your family stays yours.</strong><p>{t.privacy} No member ages, health details or household profile appear on this page.</p></div></div></>}

        {view === "settings" && <><div className="page-heading"><div><div className="eyebrow">PREFERENCES & HOUSEHOLD</div><h1>{t.profile}</h1><p>{t.profileHelp}</p></div></div><div className="settings-layout"><div className="settings-nav"><button className="settings-selected">⌂ &nbsp; Household profile</button><button>◉ &nbsp; Air alerts <span>Coming soon</span></button><button>♧ &nbsp; Privacy</button></div><section className="settings-panel"><div className="panel-heading"><div><h2>{t.profile}</h2><p>Used to personalize your daily plan. Stored locally unless a secure server is configured.</p></div><span className="secure-label">⌑ PRIVATE</span></div>{editing ? <form onSubmit={saveProfile} className="profile-form"><label>{t.city}<div className="input-with-action"><input name="city" defaultValue={profile.city} placeholder={t.cityPlaceholder} required /><button type="button" onClick={locate}>{t.location}</button></div>{locationError && <small role="alert" className="form-error">We could not match that city. Check the name or use device location.</small>}</label><div className="form-row"><label>{t.home}<select name="house" defaultValue={profile.houseType}><option value="apartment">Apartment</option><option value="independent">Independent home</option><option value="shared">Shared housing</option></select></label><label>{t.cooking}<select name="fuel" defaultValue={profile.cookingFuel}><option value="lpg">LPG</option><option value="induction">Induction</option><option value="biomass">Biomass</option><option value="other">Other</option></select></label></div><label>{t.commute}<select name="commute" defaultValue={profile.commuteMode}><option value="metro">Metro</option><option value="bus">Bus</option><option value="car">Car</option><option value="walk">Walk / cycle</option><option value="mixed">Mixed</option></select></label><div className="member-heading"><div><strong>{t.family}</strong><small>Age group and optional sensitivity only</small></div><button type="button" onClick={() => { setMemberCount(n => Math.min(n + 1, 8)); setProfile(p => ({ ...p, members: [...p.members, { id: `member-${Date.now()}`, ageGroup: "adult", vulnerabilities: [] }] })); }}>{t.add} +</button></div>{Array.from({ length: memberCount }, (_, i) => <div className="member-row" key={i}><span className="member-avatar">{i + 1}</span><select name={`age-${i}`} defaultValue={profile.members[i]?.ageGroup ?? "adult"}><option value="child">{t.child}</option><option value="adult">{t.adult}</option><option value="older_adult">{t.older}</option></select><label className="check-label"><input type="checkbox" name={`asthma-${i}`} defaultChecked={profile.members[i]?.vulnerabilities.includes("asthma")} /><span>{t.asthma}</span></label><button type="button" className="remove-member" aria-label="Remove member" onClick={() => { if (memberCount > 1) { setMemberCount(n => n - 1); setProfile(p => ({ ...p, members: p.members.filter((_, index) => index !== i) })); } }}>×</button></div>)}<label>{t.language}<select name="language" defaultValue={profile.language}><option value="en">English</option><option value="hi">हिन्दी</option></select></label><p className="privacy-note">⌑ &nbsp;{t.privacy}</p><div className="form-actions"><button type="button" className="cancel-button" onClick={() => setEditing(false)}>{t.cancel}</button><button type="submit" className="save-button">{t.save} <span>→</span></button></div></form> : <div className="saved-profile"><div className="saved-icon">✓</div><h3>{profile.city} household</h3><p>{profile.houseType} · {profile.cookingFuel} cooking · {profile.commuteMode} commute</p><p>{profile.members.length} household member{profile.members.length === 1 ? "" : "s"}</p><button className="save-button" onClick={() => setEditing(true)}>{t.edit} <span>→</span></button></div>}{savedMessage && <div className="saved-toast">✓ &nbsp;{t.savedProfile}</div>}</section></div></>}
      </div>
      <footer className="page-footer"><span>airnest <i>✳</i> <small>Made for a little more breathing room.</small></span><span>Outdoor estimates · Not medical advice</span></footer>
    </section>
    <nav className="mobile-nav" aria-label="Mobile navigation">{menu.map(item => <button key={item.id} onClick={() => { setView(item.id); setActiveGuide(null); }} className={view === item.id ? "active" : ""}><span>{item.icon}</span><small>{navLabel(item.id)}</small></button>)}</nav>
  </main>;
}

function ActionRow({ action, t, onComplete }: { action: ActionRecommendation; t: typeof copy.en; onComplete: (action: ActionRecommendation) => void }) {
  return <article className={`routine-card ${action.completed ? "routine-complete" : ""}`}><div className="routine-card-top"><span className="routine-time">{action.timing}</span><span className="routine-status">{action.completed ? "✓" : "· · ·"}</span></div><h3>{action.title}</h3><p>{action.instruction}</p><div className="routine-card-bottom"><span>{action.impact.exposureSaved != null ? `↘ ${action.impact.exposureSaved} pts est.` : t.noImpact}</span><button aria-label={action.completed ? t.completed : t.done} onClick={() => !action.completed && onComplete(action)} disabled={action.completed}>{action.completed ? "✓" : "+"}</button></div>{action.assumptions.length > 0 && <details><summary>{t.assumptions}</summary><p>{action.assumptions.join(" ")}</p></details>}</article>;
}
