import { NextRequest, NextResponse } from "next/server";
import { createRulePlan } from "@/lib/impact/engine";
import { getAirQuality } from "@/lib/services/aq";
import { actionById, store } from "@/lib/services/store";
import {
  extractBearerToken,
  fetchUserHousehold,
  getAuthenticatedUser,
  getSupabaseConfig,
} from "@/lib/services/supabase";
import type { ActionHistoryEntry, CompletedAction } from "@/lib/types";

type ActionLogRow = {
  id: string;
  action_id: string;
  completed_at: string;
  exposure_saved: number | null;
  co2_saved_kg: number | null;
};

export async function GET(request: NextRequest) {
  const settings = getSupabaseConfig();
  if (!settings) {
    return NextResponse.json(
      { error: "Server action history requires Supabase configuration.", actions: [], persisted: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Sign in to view server-saved action history." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  try {
    const user = await getAuthenticatedUser(settings, token);
    if (!user) {
      return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
    }
    const household = await fetchUserHousehold(settings, token, user.id);
    if (!household.ok) {
      return NextResponse.json({ error: "Could not load household profile." }, { status: 502 });
    }
    if (!household.profile) {
      return NextResponse.json({ actions: [], persisted: "supabase" }, { headers: { "Cache-Control": "no-store" } });
    }
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) + "T00:00:00.000Z";
    const query = new URLSearchParams({
      select: "id,action_id,completed_at,exposure_saved,co2_saved_kg",
      household_id: `eq.${household.profile.id}`,
      completed_at: `gte.${sevenDaysAgo}`,
      order: "completed_at.desc",
    });
    const res = await fetch(`${settings.url}/rest/v1/actions_log?${query}`, {
      headers: { apikey: settings.anonKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Could not retrieve action history." }, { status: 502 });
    }
    const rows = (await res.json()) as ActionLogRow[];
    const actions: ActionHistoryEntry[] = rows.map((r) => ({
      id: r.id,
      actionId: r.action_id,
      completedAt: r.completed_at,
      exposureSaved: typeof r.exposure_saved === "number" ? r.exposure_saved : r.exposure_saved !== null ? Number(r.exposure_saved) : null,
      co2SavedKg: typeof r.co2_saved_kg === "number" ? r.co2_saved_kg : r.co2_saved_kg !== null ? Number(r.co2_saved_kg) : null,
    }));
    return NextResponse.json({ actions, persisted: "supabase" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Action history lookup failed." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Request body is required." }, { status: 400 });
  }
  const payload = body as Record<string, unknown>;
  if ("impact" in payload || "exposureSaved" in payload || "co2SavedKg" in payload) {
    return NextResponse.json(
      { error: "Impact values are calculated server-side and cannot be supplied by the client." },
      { status: 400 }
    );
  }
  const { profileId, actionId } = payload;
  if (typeof actionId !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(actionId)) {
    return NextResponse.json({ error: "A valid actionId is required." }, { status: 400 });
  }

  const hasAuthHeader = request.headers.has("authorization");
  if (hasAuthHeader) {
    const settings = getSupabaseConfig();
    if (!settings) {
      return NextResponse.json(
        { error: "Server action storage is not configured." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
    const token = extractBearerToken(request);
    if (!token) {
      return NextResponse.json({ error: "Sign in to persist actions." }, { status: 401 });
    }
    try {
      const user = await getAuthenticatedUser(settings, token);
      if (!user) {
        return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
      }
      const householdRes = await fetchUserHousehold(settings, token, user.id);
      if (!householdRes.ok) {
        return NextResponse.json({ error: "Could not load household profile." }, { status: 502 });
      }
      if (!householdRes.profile) {
        return NextResponse.json({ error: "Save your household profile before logging actions." }, { status: 404 });
      }
      const household = householdRes.profile;
      const today = new Date().toISOString().slice(0, 10);

      // Find action from cached plan or deterministically reconstruct from server-side rules & AQI.
      let action = actionById(store.plans.get(household.id), actionId);
      if (!action) {
        const air = await getAirQuality(household.latitude, household.longitude);
        const rules = createRulePlan(household, air);
        action = rules.find((a) => a.id === actionId);
      }
      if (!action) {
        return NextResponse.json({ error: "Action not found in the current plan." }, { status: 404 });
      }

      const startOfDay = `${today}T00:00:00.000Z`;
      const existingQuery = new URLSearchParams({
        select: "id,action_id,completed_at,exposure_saved,co2_saved_kg",
        household_id: `eq.${household.id}`,
        action_id: `eq.${actionId}`,
        completed_at: `gte.${startOfDay}`,
        limit: "1",
      });
      const existingRes = await fetch(`${settings.url}/rest/v1/actions_log?${existingQuery}`, {
        headers: { apikey: settings.anonKey, Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (existingRes.ok) {
        const rows = (await existingRes.json()) as ActionLogRow[];
        if (rows[0]) {
          const result: CompletedAction = {
            id: rows[0].id,
            actionId: rows[0].action_id,
            completedAt: rows[0].completed_at,
            impact: action.impact,
            persisted: "supabase",
            duplicate: true,
          };
          return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
        }
      }

      const insertRes = await fetch(`${settings.url}/rest/v1/actions_log`, {
        method: "POST",
        headers: {
          apikey: settings.anonKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          household_id: household.id,
          action_id: actionId,
          exposure_saved: action.impact.exposureSaved,
          co2_saved_kg: action.impact.co2SavedKg,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });

      if (insertRes.status === 409) {
        const retryRes = await fetch(`${settings.url}/rest/v1/actions_log?${existingQuery}`, {
          headers: { apikey: settings.anonKey, Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        const retryRows = retryRes.ok ? ((await retryRes.json()) as ActionLogRow[]) : [];
        const existingRow = retryRows[0];
        return NextResponse.json(
          {
            id: existingRow?.id ?? crypto.randomUUID(),
            actionId,
            completedAt: existingRow?.completed_at ?? new Date().toISOString(),
            impact: action.impact,
            persisted: "supabase",
            duplicate: true,
          } satisfies CompletedAction,
          { headers: { "Cache-Control": "no-store" } }
        );
      }

      if (!insertRes.ok) {
        return NextResponse.json({ error: "Could not save completed action to Supabase." }, { status: 502 });
      }
      const insertedRows = (await insertRes.json()) as ActionLogRow[];
      const savedRow = insertedRows[0];
      const completed: CompletedAction = {
        id: savedRow?.id ?? crypto.randomUUID(),
        actionId,
        completedAt: savedRow?.completed_at ?? new Date().toISOString(),
        impact: action.impact,
        persisted: "supabase",
        duplicate: false,
      };
      return NextResponse.json(completed, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return NextResponse.json({ error: "Could not save completed action." }, { status: 502 });
    }
  }

  // Unauthenticated ephemeral memory fallback (honestly labeled persisted: "memory").
  if (typeof profileId !== "string" || !profileId.trim()) {
    return NextResponse.json({ error: "profileId and actionId are required." }, { status: 400 });
  }
  const action = actionById(store.plans.get(profileId), actionId);
  if (!action) {
    return NextResponse.json({ error: "Action not found in the current plan." }, { status: 404 });
  }
  const entries: CompletedAction[] = store.actions.get(profileId) ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const already = entries.find((entry) => entry.actionId === actionId && entry.completedAt.slice(0, 10) === today);
  if (already) {
    return NextResponse.json({ ...already, duplicate: true, persisted: "memory" }, { headers: { "Cache-Control": "no-store" } });
  }
  const completed: CompletedAction = {
    id: crypto.randomUUID(),
    actionId,
    completedAt: new Date().toISOString(),
    impact: action.impact,
    persisted: "memory",
    duplicate: false,
  };
  store.actions.set(profileId, [...entries, completed]);
  return NextResponse.json(completed, { headers: { "Cache-Control": "no-store" } });
}
