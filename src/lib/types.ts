export type Language = "en" | "hi";
export type AQISourceStatus = "live" | "cached" | "demo" | "unavailable";
export type Vulnerability = "child" | "older_adult" | "asthma" | "heart_lung";

export interface HouseholdMember {
  id: string;
  ageGroup: "child" | "adult" | "older_adult";
  vulnerabilities: Vulnerability[];
}

export interface HouseholdProfile {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  houseType: "apartment" | "independent" | "shared";
  cookingFuel: "lpg" | "induction" | "biomass" | "other";
  commuteMode: "car" | "metro" | "bus" | "walk" | "mixed";
  language: Language;
  members: HouseholdMember[];
}

export interface ForecastPoint { time: string; pm2_5: number | null; }
export interface ForecastData { points: ForecastPoint[]; }

export interface AirQualityData {
  aqi: number | null;
  category: string;
  pm2_5: number | null;
  pm10: number | null;
  sourceStatus: AQISourceStatus;
  observedAt: string | null;
  forecast: ForecastData;
}

export interface ImpactNumbers {
  exposureSaved: number | null;
  co2SavedKg: number | null;
  basis: string;
}

export interface ActionRecommendation {
  id: string;
  period: "morning" | "afternoon" | "evening";
  title: string;
  instruction: string;
  why: string;
  timing: string;
  impact: ImpactNumbers;
  assumptions: string[];
  completed: boolean;
  primary?: boolean;
}

export interface DailyPlan {
  date: string;
  smogBudget: SmogBudget;
  routine: ActionRecommendation[];
  indoorHacks: ActionRecommendation[];
  alternatives: ActionRecommendation[];
  source: "rules" | "ai";
}

export interface SmogBudget {
  referenceExposure: number;
  baselineExposure: number | null;
  estimatedExposureAfterActions: number | null;
  remainingPercent: number | null;
  basis: string;
}

export interface CompletedAction {
  id: string;
  actionId: string;
  completedAt: string;
  impact: ImpactNumbers;
}

export interface CommunityStats {
  name: string;
  challenge: string;
  participantCount: number | null;
  co2SavedKg: number | null;
  source: "live" | "demo" | "unavailable";
}
