import type { ActionRecommendation, AirQualityData, HouseholdProfile, ImpactNumbers, SmogBudget } from "@/lib/types";

// Planning assumptions are intentionally visible in every action. CO₂ uses indicative
// passenger-km factors (car 0.192, metro 0.041 kg/km) and a default 5 km one-way trip.
// Exposure values are relative ambient PM2.5 person-hours, not personal dose estimates.
const ASSUMED_TRIP_KM = 5;
const CAR_KG_PER_KM = 0.192;
const METRO_KG_PER_KM = 0.041;
const SMOG_BUDGET_REFERENCE = 100;
const ASSUMED_OUTDOOR_HOURS = 1;

/**
 * An illustrative planning meter, not a health or safe-exposure threshold.
 * The starting burden is current outdoor PM2.5 × one assumed outdoor hour for
 * one person. Only explicit exposureSaved estimates from self-reported completed
 * actions reduce that burden. Units are relative ambient PM2.5 person-hours (µg·h/m³).
 */
export function calculateSmogBudget(pm2_5: number | null, actions: ActionRecommendation[]): SmogBudget {
  if (pm2_5 === null || !Number.isFinite(pm2_5) || pm2_5 < 0) {
    return {
      referenceExposure: SMOG_BUDGET_REFERENCE,
      baselineExposure: null,
      estimatedExposureAfterActions: null,
      remainingPercent: null,
      basis: "Current PM2.5 is unavailable, so the planning estimate cannot be calculated. This reference is not a health or safe-exposure threshold.",
    };
  }
  const baselineExposure = pm2_5 * ASSUMED_OUTDOOR_HOURS;
  const saved = actions.reduce((total, action) => {
    const estimate = action.completed ? action.impact.exposureSaved : null;
    return total + (typeof estimate === "number" && Number.isFinite(estimate) && estimate > 0 ? estimate : 0);
  }, 0);
  const estimatedExposureAfterActions = Math.max(0, baselineExposure - saved);
  const remainingPercent = Math.max(0, Math.min(100, ((SMOG_BUDGET_REFERENCE - estimatedExposureAfterActions) / SMOG_BUDGET_REFERENCE) * 100));
  return {
    referenceExposure: SMOG_BUDGET_REFERENCE,
    baselineExposure: Number(baselineExposure.toFixed(1)),
    estimatedExposureAfterActions: Number(estimatedExposureAfterActions.toFixed(1)),
    remainingPercent: Number(remainingPercent.toFixed(1)),
    basis: `Illustrative app planning scale: ${SMOG_BUDGET_REFERENCE} µg·h/m³ for one person, not a health or safe-exposure threshold. Baseline assumes one outdoor hour at current PM2.5 (${pm2_5} µg/m³); only exposureSaved estimates from actions you marked done are subtracted. Results are estimates, not measured personal exposure.`,
  };
}

export function commuteImpact(profile: HouseholdProfile): ImpactNumbers {
  if (profile.commuteMode === "car") {
    return { exposureSaved: null, co2SavedKg: Number(((CAR_KG_PER_KM - METRO_KG_PER_KM) * ASSUMED_TRIP_KM).toFixed(2)), basis: "Estimate: switching one 5 km one-way car trip to metro; indicative factors 0.192 and 0.041 kg CO₂/passenger-km." };
  }
  return { exposureSaved: null, co2SavedKg: null, basis: "No comparable trip distance or travel mode change is available, so no CO₂ estimate is shown." };
}

export function outdoorAvoidanceImpact(aqi: AirQualityData): ImpactNumbers {
  if (aqi.pm2_5 === null || aqi.pm2_5 <= 0) return { exposureSaved: null, co2SavedKg: null, basis: "PM2.5 is unavailable; no exposure estimate is shown." };
  // Illustrative 1 hour outdoor activity avoided, compared with an assumed 50% indoor level.
  const saved = aqi.pm2_5 * 0.5;
  return { exposureSaved: Number(saved.toFixed(1)), co2SavedKg: null, basis: `Estimate: one person-hour avoided outdoors; indoor concentration assumed to be 50% of current outdoor PM2.5 (${aqi.pm2_5} µg/m³). This is not a personal dose measurement.` };
}

export function createRulePlan(profile: HouseholdProfile, aqi: AirQualityData): ActionRecommendation[] {
  const severe = aqi.aqi !== null && aqi.aqi > 150;
  const actions: ActionRecommendation[] = [
    {
      id: "morning-outdoor", period: "morning", title: severe ? "Move the walk indoors" : "Check air before heading out",
      instruction: severe ? "Choose an indoor activity for the morning and keep windows closed while outdoor air is poor." : "Check the AQI before a longer outdoor activity; shorten it if air quality worsens.",
      why: severe ? "Outdoor particle levels are elevated today." : "Air quality can change through the day.", timing: "Morning",
      impact: severe ? outdoorAvoidanceImpact(aqi) : { exposureSaved: null, co2SavedKg: null, basis: "No avoided exposure estimate without a confirmed activity and duration." },
      assumptions: severe ? ["Uses current outdoor AQI and PM2.5; indoor exposure varies by building and filtration."] : ["No activity duration or indoor concentration was provided."], completed: false, primary: true,
    },
    {
      id: "afternoon-ventilate", period: "afternoon", title: "Ventilate only during a cleaner window",
      instruction: "Compare forecast PM2.5 with current conditions. Open windows briefly only if the forecast is meaningfully lower; otherwise keep them closed.",
      why: "Ventilating during a cleaner period can reduce indoor particle buildup without bringing in a higher outdoor level.", timing: "Afternoon, if forecast supports it",
      impact: { exposureSaved: null, co2SavedKg: null, basis: "No indoor/outdoor concentration or ventilation rate is available to calculate a reduction." }, assumptions: ["The forecast is an estimate, not a guarantee of local conditions."], completed: false,
    },
    {
      id: "evening-commute", period: "evening", title: profile.commuteMode === "car" ? "Consider a lower-emission commute" : "Keep your commute plan air-aware",
      instruction: profile.commuteMode === "car" ? "If practical, use metro for one routine trip." : "Prefer your usual public or covered route when practical.",
      why: "A shared electric transit trip can have lower estimated emissions than a solo car trip.", timing: "Next routine trip",
      impact: commuteImpact(profile), assumptions: ["CO₂ estimate assumes one 5 km trip and indicative average passenger-km factors; actual routes and occupancy vary."], completed: false,
    },
  ];
  return actions;
}
