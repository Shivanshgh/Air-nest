import type { ActionRecommendation, AirQualityData, DailyPlan, HouseholdProfile } from "@/lib/types";

type Copy = { id: string; instruction: string; why: string };

/** Optional narrative-only enrichment. Calculated impact fields are never accepted from the model. */
export async function enrichWithClaude(plan: DailyPlan, profile: HouseholdProfile, air: AirQualityData): Promise<DailyPlan> {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL;
  if (!key || !model) return plan;
  try {
    const actions = plan.routine;
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal: AbortSignal.timeout(12000),
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: 700, system: `You are AirNest, a cautious family air-quality explainer. Return JSON only: {"routine":[{"id":string,"instruction":string,"why":string}]}. Include each supplied action ID once. Use ${profile.language === "hi" ? "Hindi" : "English"}. Never diagnose. Do not add any numbers, measurements, percentages, times, or dates; use only action IDs. Do not change recommendations or imply medical certainty.`, messages: [{ role: "user", content: JSON.stringify({ profile: { city: profile.city, houseType: profile.houseType, cookingFuel: profile.cookingFuel, commuteMode: profile.commuteMode, members: profile.members.map((m) => ({ ageGroup: m.ageGroup, vulnerabilities: m.vulnerabilities })) }, air: { aqi: air.aqi, category: air.category, pm2_5: air.pm2_5 }, actions: actions.map((a) => ({ id: a.id, title: a.title, instruction: a.instruction, why: a.why, impact: a.impact, assumptions: a.assumptions })) }) }] }),
    });
    if (!response.ok) return plan;
    const payload = await response.json() as { content?: { type?: string; text?: string }[] };
    const text = payload.content?.find((part) => part.type === "text")?.text;
    if (!text) return plan;
    const parsed = JSON.parse(text) as { routine?: unknown };
    const copy = validateCopy(parsed.routine, actions);
    if (!copy) return plan;
    return { ...plan, source: "ai", routine: actions.map((action) => ({ ...action, instruction: copy.get(action.id)!.instruction, why: copy.get(action.id)!.why })) };
  } catch {
    return plan;
  }
}

function validateCopy(value: unknown, actions: ActionRecommendation[]): Map<string, Copy> | null {
  if (!Array.isArray(value) || value.length !== actions.length) return null;
  const expected = new Set(actions.map((action) => action.id));
  const out = new Map<string, Copy>();
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || !expected.has(row.id) || out.has(row.id) || typeof row.instruction !== "string" || typeof row.why !== "string") return null;
    if (row.instruction.length > 280 || row.why.length > 280 || /\d|\b(?:percent|percentage|µg|mg|ppm|kg|CO₂|AQI|PM2\.5)\b/i.test(`${row.instruction} ${row.why}`)) return null;
    out.set(row.id, { id: row.id, instruction: row.instruction, why: row.why });
  }
  return out.size === expected.size ? out : null;
}
