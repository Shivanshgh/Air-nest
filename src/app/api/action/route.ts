import { NextRequest, NextResponse } from "next/server";
import { actionById, store } from "@/lib/services/store";
import type { CompletedAction } from "@/lib/types";

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const { profileId, actionId } = (body && typeof body === "object" ? body : {}) as { profileId?: unknown; actionId?: unknown };
  if (typeof profileId !== "string" || typeof actionId !== "string") return NextResponse.json({ error: "profileId and actionId are required." }, { status: 400 });
  const action = actionById(store.plans.get(profileId), actionId);
  if (!action) return NextResponse.json({ error: "Action not found in the current plan." }, { status: 404 });
  const entries: CompletedAction[] = store.actions.get(profileId) ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const already = entries.find((entry) => entry.actionId === actionId && entry.completedAt.slice(0, 10) === today);
  if (already) return NextResponse.json(already);
  const completed = { id: crypto.randomUUID(), actionId, completedAt: new Date().toISOString(), impact: action.impact };
  store.actions.set(profileId, [...entries, completed]);
  return NextResponse.json(completed, { headers: { "Cache-Control": "no-store" } });
}
