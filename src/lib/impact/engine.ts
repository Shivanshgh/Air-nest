import type { ActionRecommendation, AirQualityData, HouseholdProfile, ImpactNumbers, SmogBudget } from "@/lib/types";

// Planning assumptions are intentionally visible in every action. CO₂ uses indicative
// passenger-km factors (car 0.192, metro 0.041 kg/km) and a default 5 km one-way trip.
// Exposure values are relative ambient PM2.5 person-hours, not personal dose estimates.
const ASSUMED_TRIP_KM = 5;
const CAR_KG_PER_KM = 0.192;
const METRO_KG_PER_KM = 0.041;
export const SMOG_BUDGET_REFERENCE = 100;
const ASSUMED_OUTDOOR_HOURS = 1;

/**
 * An illustrative planning meter, not a health or safe-exposure threshold.
 * The starting burden is current outdoor PM2.5 × one assumed outdoor hour for
 * one person. Only explicit exposureSaved estimates from unique completed actions
 * reduce that burden. Units are relative ambient PM2.5 person-hours (µg·h/m³).
 */
export function calculateSmogBudget(pm2_5: number | null, actions: ActionRecommendation[]): SmogBudget {
  if (pm2_5 === null || !Number.isFinite(pm2_5) || pm2_5 < 0) {
    return {
      referenceExposure: SMOG_BUDGET_REFERENCE,
      baselineExposure: null,
      estimatedExposureAfterActions: null,
      remainingPercent: null,
      basis:
        "Current PM2.5 is unavailable, so the planning estimate cannot be calculated. This reference is not a health or safe-exposure threshold.",
    };
  }
  const baselineExposure = pm2_5 * ASSUMED_OUTDOOR_HOURS;
  const seenActionIds = new Set<string>();
  const saved = actions.reduce((total, action) => {
    if (!action.completed || seenActionIds.has(action.id)) return total;
    seenActionIds.add(action.id);
    const estimate = action.impact.exposureSaved;
    return total + (typeof estimate === "number" && Number.isFinite(estimate) && estimate > 0 ? estimate : 0);
  }, 0);
  const estimatedExposureAfterActions = Math.max(0, baselineExposure - saved);
  const remainingPercent = Math.max(
    0,
    Math.min(100, ((SMOG_BUDGET_REFERENCE - estimatedExposureAfterActions) / SMOG_BUDGET_REFERENCE) * 100)
  );
  return {
    referenceExposure: SMOG_BUDGET_REFERENCE,
    baselineExposure: Number(baselineExposure.toFixed(1)),
    estimatedExposureAfterActions: Number(estimatedExposureAfterActions.toFixed(1)),
    remainingPercent: Number(remainingPercent.toFixed(1)),
    basis: `Illustrative app planning scale: ${SMOG_BUDGET_REFERENCE} µg·h/m³ for one person, not a health or safe-exposure threshold. Baseline assumes one outdoor hour at current PM2.5 (${pm2_5} µg/m³); only exposureSaved estimates from unique actions you marked done are subtracted. Results are estimates, not measured personal exposure.`,
  };
}

export function commuteImpact(profile: HouseholdProfile): ImpactNumbers {
  const hi = profile.language === "hi";
  if (profile.commuteMode === "car") {
    return {
      exposureSaved: null,
      co2SavedKg: Number(((CAR_KG_PER_KM - METRO_KG_PER_KM) * ASSUMED_TRIP_KM).toFixed(2)),
      basis: hi
        ? "अनुमान: 5 किमी की एक कार यात्रा को मेट्रो में बदलना; सांकेतिक कारक 0.192 और 0.041 किग्रा CO₂/यात्री-किमी।"
        : "Estimate: switching one 5 km one-way car trip to metro; indicative factors 0.192 and 0.041 kg CO₂/passenger-km.",
    };
  }
  return {
    exposureSaved: null,
    co2SavedKg: null,
    basis: hi
      ? "तुलनीय दूरी या यात्रा-मोड बदलाव उपलब्ध नहीं है, इसलिए CO₂ बचत नहीं दिखाई गई।"
      : "No comparable trip distance or travel mode change is available, so no CO₂ estimate is shown.",
  };
}

export function outdoorAvoidanceImpact(aqi: AirQualityData, language: HouseholdProfile["language"] = "en"): ImpactNumbers {
  const hi = language === "hi";
  if (aqi.pm2_5 === null || !Number.isFinite(aqi.pm2_5) || aqi.pm2_5 <= 0) {
    return {
      exposureSaved: null,
      co2SavedKg: null,
      basis: hi ? "PM2.5 उपलब्ध नहीं; संपर्क-बचत का अनुमान नहीं दिखाया गया।" : "PM2.5 is unavailable; no exposure estimate is shown.",
    };
  }
  // Illustrative 1 hour outdoor activity avoided, compared with an assumed 50% indoor level.
  const saved = aqi.pm2_5 * 0.5;
  return {
    exposureSaved: Number(saved.toFixed(1)),
    co2SavedKg: null,
    basis: hi
      ? `अनुमान: बाहर 1 व्यक्ति-घंटा टालना; घर के भीतर PM2.5 बाहर (${aqi.pm2_5} µg/m³) का 50% माना गया है। यह व्यक्तिगत माप नहीं है।`
      : `Estimate: one person-hour avoided outdoors; indoor concentration assumed to be 50% of current outdoor PM2.5 (${aqi.pm2_5} µg/m³). This is not a personal dose measurement.`,
  };
}

export function createRulePlan(profile: HouseholdProfile, aqi: AirQualityData): ActionRecommendation[] {
  const hi = profile.language === "hi";
  const hasSensitive = profile.members.some(
    (m) =>
      m.ageGroup === "child" ||
      m.ageGroup === "older_adult" ||
      m.vulnerabilities.includes("asthma") ||
      m.vulnerabilities.includes("heart_lung")
  );
  const severe = aqi.aqi !== null && (aqi.aqi > 150 || (hasSensitive && aqi.aqi > 100));
  const cleanerWindow = findCleanerForecastTime(aqi);

  const morningTitle = severe
    ? hi
      ? "सुबह की सैर घर के अंदर रखें"
      : "Move the walk indoors"
    : hi
      ? "बाहर जाने से पहले हवा जांचें"
      : "Check air before heading out";

  const morningInstruction = severe
    ? hi
      ? hasSensitive
        ? "बच्चों, बुजुर्गों या संवेदनशील सदस्यों के लिए आज की गतिविधि घर के भीतर रखें और खराब हवा में खिड़कियां बंद रखें।"
        : "आज सुबह घर के भीतर गतिविधि चुनें और बाहर हवा खराब होने तक खिड़कियां बंद रखें।"
      : hasSensitive
        ? "Keep children, older adults, or sensitive members indoors for morning activity and keep windows closed while outdoor air is elevated."
        : "Choose an indoor activity for the morning and keep windows closed while outdoor air is poor."
    : hi
      ? "लंबी बाहरी गतिविधि से पहले AQI देखें; हवा बिगड़ने पर समय कम करें।"
      : "Check the AQI before a longer outdoor activity; shorten it if air quality worsens.";

  const morningWhy = severe
    ? hi
      ? "आज बाहर के कण (PM) स्तर बढ़े हुए हैं।"
      : "Outdoor particle levels are elevated today."
    : hi
      ? "दिन भर में वायु गुणवत्ता बदल सकती है।"
      : "Air quality can change through the day.";

  const afternoonInstruction =
    profile.cookingFuel === "biomass"
      ? hi
        ? "खाना पकाते समय धुआं बाहर निकालने की पर्याप्त वेंटिलेशन रखें; बाहर PM2.5 कम दिखने पर ही खिड़कियां थोड़ी देर खोलें।"
        : "Keep cooking smoke vented safely while cooking; open windows briefly only when outdoor PM2.5 is lower."
      : profile.cookingFuel === "lpg"
        ? hi
          ? "खाना बनाते समय चिमनी या एग्ज़ॉस्ट चलाएं। बाहर का पूर्वानुमान काफी कम होने पर ही थोड़ी देर खिड़कियां खोलें।"
          : "Run an exhaust fan while cooking with gas. Open windows briefly only if the outdoor forecast is meaningfully lower."
        : hi
          ? "वर्तमान स्थिति से पूर्वानुमान PM2.5 की तुलना करें। काफी कम स्तर होने पर ही थोड़ी देर खिड़कियां खोलें; अन्यथा बंद रखें।"
          : "Compare forecast PM2.5 with current conditions. Open windows briefly only if the forecast is meaningfully lower; otherwise keep them closed.";

  const afternoonTiming = cleanerWindow
    ? hi
      ? `अनुमानित साफ़ समय: ${cleanerWindow} के आसपास`
      : `Around ${cleanerWindow} if forecast stays lower`
    : hi
      ? "दोपहर, यदि पूर्वानुमान सहारा दे"
      : "Afternoon, if forecast supports it";

  return [
    {
      id: "morning-outdoor",
      period: "morning",
      title: morningTitle,
      instruction: morningInstruction,
      why: morningWhy,
      timing: hi ? "सुबह" : "Morning",
      impact: severe
        ? outdoorAvoidanceImpact(aqi, profile.language)
        : {
            exposureSaved: null,
            co2SavedKg: null,
            basis: hi
              ? "निर्धारित गतिविधि और अवधि के बिना संपर्क-बचत का अनुमान उपलब्ध नहीं।"
              : "No avoided exposure estimate without a confirmed activity and duration.",
          },
      assumptions: severe
        ? [
            hi
              ? "वर्तमान बाहरी AQI और PM2.5 पर आधारित; घर के अंदर की हवा भवन और फ़िल्ट्रेशन पर निर्भर करती है।"
              : "Uses current outdoor AQI and PM2.5; indoor exposure varies by building and filtration.",
          ]
        : [
            hi
              ? "गतिविधि की अवधि या घर के भीतर का माप उपलब्ध नहीं है।"
              : "No activity duration or indoor concentration was provided.",
          ],
      completed: false,
      primary: true,
    },
    {
      id: "afternoon-ventilate",
      period: "afternoon",
      title: hi ? "केवल साफ़ समय में हवा आने दें" : "Ventilate only during a cleaner window",
      instruction: afternoonInstruction,
      why: hi
        ? "कम प्रदूषण वाले समय में वेंटिलेशन से अंदर का जमाव घट सकता है, बिना बाहर की ज़्यादा धूल लाए।"
        : "Ventilating during a cleaner period can reduce indoor particle buildup without bringing in a higher outdoor level.",
      timing: afternoonTiming,
      impact: {
        exposureSaved: null,
        co2SavedKg: null,
        basis: hi
          ? "कमी की गणना के लिए अंदर/बाहर का वास्तविक माप या वेंटिलेशन दर उपलब्ध नहीं है।"
          : "No indoor/outdoor concentration or ventilation rate is available to calculate a reduction.",
      },
      assumptions: [
        hi ? "पूर्वानुमान केवल एक अनुमान है, स्थानीय स्थिति की गारंटी नहीं।" : "The forecast is an estimate, not a guarantee of local conditions.",
      ],
      completed: false,
    },
    {
      id: "evening-commute",
      period: "evening",
      title:
        profile.commuteMode === "car"
          ? hi
            ? "कम उत्सर्जन वाली यात्रा चुनें"
            : "Consider a lower-emission commute"
          : hi
            ? "अपनी हवा-सजग यात्रा योजना बनाए रखें"
            : "Keep your commute plan air-aware",
      instruction:
        profile.commuteMode === "car"
          ? hi
            ? "यदि संभव हो, एक नियमित यात्रा के लिए मेट्रो का उपयोग करें।"
            : "If practical, use metro for one routine trip."
          : hi
            ? "संभव हो तो अपनी नियमित सार्वजनिक या ढकी हुई यात्रा चुनें।"
            : "Prefer your usual public or covered route when practical.",
      why: hi
        ? "अकेले कार की तुलना में साझा इलेक्ट्रिक ट्रांज़िट से अनुमानित उत्सर्जन कम हो सकता है।"
        : "A shared electric transit trip can have lower estimated emissions than a solo car trip.",
      timing: hi ? "अगली नियमित यात्रा" : "Next routine trip",
      impact: commuteImpact(profile),
      assumptions: [
        hi
          ? "CO₂ अनुमान 5 किमी की एक यात्रा और सांकेतिक औसत कारकों पर आधारित है; वास्तविक मार्ग और भराव भिन्न हो सकते हैं।"
          : "CO₂ estimate assumes one 5 km trip and indicative average passenger-km factors; actual routes and occupancy vary.",
      ],
      completed: false,
    },
  ];
}

function findCleanerForecastTime(aqi: AirQualityData): string | null {
  const points = aqi.forecast?.points ?? [];
  if (!points.length || aqi.pm2_5 === null) return null;
  let best: { time: string; pm2_5: number } | null = null;
  for (const pt of points.slice(0, 12)) {
    if (pt.pm2_5 !== null && Number.isFinite(pt.pm2_5) && pt.pm2_5 < aqi.pm2_5 * 0.85) {
      if (!best || pt.pm2_5 < best.pm2_5) best = { time: pt.time, pm2_5: pt.pm2_5 };
    }
  }
  if (!best) return null;
  const parsed = new Date(best.time);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
