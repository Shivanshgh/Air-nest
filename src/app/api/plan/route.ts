import { NextRequest, NextResponse } from "next/server";
import type { CompletedAction, DailyPlan } from "@/lib/types";
import { getAirQuality } from "@/lib/services/aq";
import { createRulePlan } from "@/lib/impact/engine";
import { enrichWithClaude } from "@/lib/services/ai";
import { store, validProfile } from "@/lib/services/store";

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const profile = body && typeof body === "object" ? (body as { profile?: unknown }).profile : undefined;
  if (!validProfile(profile)) return NextResponse.json({ error: "A valid household profile is required." }, { status: 400 });
  const today = new Date().toISOString().slice(0, 10);
  const existing = store.plans.get(profile.id);
  if (existing?.date === today) return NextResponse.json(withCompletions(existing, profile.id, today), { headers: { "Cache-Control": "no-store" } });
  const air = await getAirQuality(profile.latitude, profile.longitude);
  const plan: DailyPlan = { date: today, routine: createRulePlan(profile, air), indoorHacks: [], alternatives: [], source: "rules" };
  const enriched = await enrichWithClaude(plan, profile, air);
  store.plans.set(profile.id, enriched);
  return NextResponse.json(withCompletions(enriched, profile.id, today), { headers: { "Cache-Control": "no-store" } });
}

function withCompletions(plan: DailyPlan, profileId: string, today: string): DailyPlan {
  const entries: CompletedAction[] = store.actions.get(profileId) ?? [];
  const completed = new Set(entries.filter((action) => action.completedAt.slice(0, 10) === today).map((action) => action.actionId));
  const update = (actions: DailyPlan["routine"]) => actions.map((action) => ({ ...action, completed: completed.has(action.id) }));
  return { ...plan, routine: update(plan.routine), indoorHacks: update(plan.indoorHacks), alternatives: update(plan.alternatives) };
}
