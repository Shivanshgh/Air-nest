import { NextRequest, NextResponse } from "next/server";
import type { CompletedAction, DailyPlan } from "@/lib/types";
import { getAirQuality } from "@/lib/services/aq";
import { calculateSmogBudget, createRulePlan } from "@/lib/impact/engine";
import { enrichWithClaude } from "@/lib/services/ai";
import { planCacheKey, store, validProfile } from "@/lib/services/store";
import { extractBearerToken, fetchUserHousehold, getAuthenticatedUser, getSupabaseConfig } from "@/lib/services/supabase";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const bodyObj = body && typeof body === "object" ? (body as { profile?: unknown; aqi?: unknown }) : {};
  const profile = bodyObj.profile;
  if (!validProfile(profile)) {
    return NextResponse.json({ error: "A valid household profile is required." }, { status: 400 });
  }

  const clientAq = isValidClientAirQuality(bodyObj.aqi) ? bodyObj.aqi : null;
  const today = new Date().toISOString().slice(0, 10);
  const cacheKey = planCacheKey(profile, today);
  const existing = store.plans.get(cacheKey);
  if (existing && (existing.smogBudget.baselineExposure !== null || !clientAq)) {
    const completedIds = await loadCompletedIds(request, profile.id, today);
    return NextResponse.json(withCompletions(existing, completedIds), { headers: { "Cache-Control": "no-store" } });
  }

  const serverAir = await getAirQuality(profile.latitude, profile.longitude);
  const air =
    serverAir.sourceStatus !== "unavailable" && serverAir.aqi !== null
      ? serverAir
      : clientAq ?? serverAir;
  const routine = createRulePlan(profile, air);
  const plan: DailyPlan = {
    date: today,
    smogBudget: calculateSmogBudget(air.pm2_5, routine),
    routine,
    indoorHacks: [],
    alternatives: [],
    source: "rules",
  };
  const enriched = await enrichWithClaude(plan, profile, air);
  store.plans.set(cacheKey, enriched);
  store.plans.set(profile.id, enriched);

  const completedIds = await loadCompletedIds(request, profile.id, today);
  return NextResponse.json(withCompletions(enriched, completedIds), { headers: { "Cache-Control": "no-store" } });
}

function isValidClientAirQuality(value: unknown): value is import("@/lib/types").AirQualityData {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const validStatus =
    v.sourceStatus === "live" ||
    v.sourceStatus === "live (direct)" ||
    v.sourceStatus === "cached" ||
    v.sourceStatus === "stale";
  return validStatus && typeof v.aqi === "number" && Number.isFinite(v.aqi);
}

async function loadCompletedIds(request: NextRequest, profileId: string, today: string): Promise<Set<string>> {
  const settings = getSupabaseConfig();
  const token = extractBearerToken(request);
  if (settings && token) {
    try {
      const user = await getAuthenticatedUser(settings, token);
      if (user) {
        const household = await fetchUserHousehold(settings, token, user.id);
        if (household.ok && household.profile) {
          const startOfDay = `${today}T00:00:00.000Z`;
          const query = new URLSearchParams({
            select: "action_id",
            household_id: `eq.${household.profile.id}`,
            completed_at: `gte.${startOfDay}`,
          });
          const res = await fetch(`${settings.url}/rest/v1/actions_log?${query}`, {
            headers: { apikey: settings.anonKey, Authorization: `Bearer ${token}` },
            cache: "no-store",
            signal: AbortSignal.timeout(8000),
          });
          if (res.ok) {
            const rows = (await res.json()) as { action_id?: string }[];
            return new Set(rows.map((r) => r.action_id).filter((id): id is string => typeof id === "string"));
          }
        }
      }
    } catch {
      // Fall back to in-memory completions if DB lookup transiently fails.
    }
  }
  const entries: CompletedAction[] = store.actions.get(profileId) ?? [];
  return new Set(entries.filter((action) => action.completedAt.slice(0, 10) === today).map((action) => action.actionId));
}

function withCompletions(plan: DailyPlan, completed: Set<string>): DailyPlan {
  const update = (actions: DailyPlan["routine"]) =>
    actions.map((action) => ({ ...action, completed: completed.has(action.id) }));
  const routine = update(plan.routine);
  return {
    ...plan,
    smogBudget: calculateSmogBudget(plan.smogBudget.baselineExposure, routine),
    routine,
    indoorHacks: update(plan.indoorHacks),
    alternatives: update(plan.alternatives),
  };
}
