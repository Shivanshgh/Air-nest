import type { ActionRecommendation, CompletedAction, DailyPlan, HouseholdProfile } from "@/lib/types";

// Ephemeral in-memory fallback for unauthenticated local/demo sessions only.
// Durable multi-session persistence uses Supabase (profiles, actions_log, communities).
const root = globalThis as typeof globalThis & {
  airNestStore?: { plans: Map<string, DailyPlan>; actions: Map<string, CompletedAction[]> };
};
export const store = (root.airNestStore ??= { plans: new Map(), actions: new Map() });

export function validProfile(value: unknown): value is HouseholdProfile {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<HouseholdProfile>;
  if (typeof p.id !== "string" || p.id.trim().length === 0 || p.id.length > 100) return false;
  if (typeof p.name !== "string" || p.name.length > 100) return false;
  if (typeof p.city !== "string" || p.city.trim().length === 0 || p.city.length > 100) return false;
  if (
    !Number.isFinite(p.latitude) ||
    !Number.isFinite(p.longitude) ||
    (p.latitude as number) < -90 ||
    (p.latitude as number) > 90 ||
    (p.longitude as number) < -180 ||
    (p.longitude as number) > 180
  ) {
    return false;
  }
  if (!Array.isArray(p.members) || p.members.length === 0 || p.members.length > 12) return false;
  const validMembers = p.members.every((member) => {
    if (!member || typeof member !== "object") return false;
    const m = member as HouseholdProfile["members"][number];
    return (
      typeof m.id === "string" &&
      m.id.trim().length > 0 &&
      m.id.length <= 100 &&
      ["child", "adult", "older_adult"].includes(m.ageGroup) &&
      Array.isArray(m.vulnerabilities) &&
      m.vulnerabilities.length <= 4 &&
      m.vulnerabilities.every((v) => ["child", "older_adult", "asthma", "heart_lung"].includes(v))
    );
  });
  if (!validMembers) return false;
  return (
    ["apartment", "independent", "shared"].includes(String(p.houseType)) &&
    ["lpg", "induction", "biomass", "other"].includes(String(p.cookingFuel)) &&
    ["car", "metro", "bus", "walk", "mixed"].includes(String(p.commuteMode)) &&
    ["en", "hi"].includes(String(p.language))
  );
}

export function planCacheKey(profile: HouseholdProfile, date: string): string {
  const memberSig = profile.members
    .map((m) => `${m.ageGroup}:${[...new Set(m.vulnerabilities)].sort().join(",")}`)
    .join("|");
  return [
    profile.id,
    date,
    profile.latitude.toFixed(3),
    profile.longitude.toFixed(3),
    profile.houseType,
    profile.cookingFuel,
    profile.commuteMode,
    profile.language,
    memberSig,
  ].join("::");
}

export function actionById(plan: DailyPlan | undefined, id: string): ActionRecommendation | undefined {
  return (
    plan?.routine.find((action) => action.id === id) ??
    plan?.indoorHacks.find((action) => action.id === id) ??
    plan?.alternatives.find((action) => action.id === id)
  );
}
