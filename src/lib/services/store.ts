import type { ActionRecommendation, CompletedAction, DailyPlan, HouseholdProfile } from "@/lib/types";

// Development fallback only. Serverless instances may have separate, ephemeral memory.
const root = globalThis as typeof globalThis & { airNestStore?: { plans: Map<string, DailyPlan>; actions: Map<string, CompletedAction[]> } };
export const store = root.airNestStore ??= { plans: new Map(), actions: new Map() };

export function validProfile(value: unknown): value is HouseholdProfile {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<HouseholdProfile>;
  return typeof p.id === "string" && p.id.length > 0 && typeof p.name === "string" && typeof p.city === "string" &&
    Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && (p.latitude as number) >= -90 && (p.latitude as number) <= 90 &&
    (p.longitude as number) >= -180 && (p.longitude as number) <= 180 && Array.isArray(p.members) && p.members.every((member) => {
      if (!member || typeof member !== "object") return false;
      const m = member as HouseholdProfile["members"][number];
      return typeof m.id === "string" && ["child", "adult", "older_adult"].includes(m.ageGroup) && Array.isArray(m.vulnerabilities) && m.vulnerabilities.every((v) => ["child", "older_adult", "asthma", "heart_lung"].includes(v));
    }) &&
    ["apartment", "independent", "shared"].includes(String(p.houseType)) && ["lpg", "induction", "biomass", "other"].includes(String(p.cookingFuel)) &&
    ["car", "metro", "bus", "walk", "mixed"].includes(String(p.commuteMode)) && ["en", "hi"].includes(String(p.language));
}

export function actionById(plan: DailyPlan | undefined, id: string): ActionRecommendation | undefined {
  return plan?.routine.find((action) => action.id === id) ?? plan?.indoorHacks.find((action) => action.id === id) ?? plan?.alternatives.find((action) => action.id === id);
}
