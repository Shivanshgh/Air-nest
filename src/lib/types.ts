export type Language = "en" | "hi";
export type AQISourceStatus = "live" | "live (direct)" | "cached" | "stale" | "demo" | "unavailable";
export type UnavailableReason =
  | "rate_limited"
  | "timeout"
  | "network"
  | "bad_response"
  | "invalid_coordinates";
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

export interface GeoLocationResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface ComparedCity {
  id: string;
  city: string;
  latitude: number;
  longitude: number;
}

export interface ForecastPoint { time: string; pm2_5: number | null; us_aqi?: number | null; }
export interface ForecastData { points: ForecastPoint[]; }

export interface AirQualityData {
  aqi: number | null;
  category: string;
  pm2_5: number | null;
  pm10: number | null;
  temperatureC?: number | null;
  humidityPercent?: number | null;
  windSpeedKmh?: number | null;
  sourceStatus: AQISourceStatus;
  reason?: UnavailableReason;
  observedAt: string | null;
  cachedAt?: number;
  forecast: ForecastData;
}

export interface AirTrendPoint {
  time: string;
  pm2_5: number | null;
  us_aqi: number | null;
}

export interface AirTrendData {
  sourceStatus: "live" | "live (direct)" | "cached" | "stale" | "unavailable";
  reason?: UnavailableReason;
  currentTime: string | null;
  cachedAt?: number;
  points: AirTrendPoint[];
  past24h: AirTrendPoint[];
  next48h: AirTrendPoint[];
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
  persisted?: "supabase" | "memory";
  duplicate?: boolean;
}

export interface ActionHistoryEntry {
  id: string;
  actionId: string;
  completedAt: string;
  exposureSaved: number | null;
  co2SavedKg: number | null;
}

export interface AuthUser {
  id: string;
  email: string;
}

export interface CommunityStats {
  id?: string | null;
  name: string;
  challenge: string;
  participantCount: number | null;
  actionCount?: number | null;
  co2SavedKg: number | null;
  joined?: boolean;
  contributedActionIds?: string[];
  source: "live" | "demo" | "unavailable";
  message?: string;
}
