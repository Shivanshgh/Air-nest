import { NextRequest, NextResponse } from "next/server";
import type { CommunityStats } from "@/lib/types";

type CommunityAction = "join" | "complete_action";
const unavailable: CommunityStats = { name: "", challenge: "", participantCount: null, co2SavedKg: null, source: "unavailable" };

function configuration() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return base && anon ? { base, anon } : null;
}

export async function GET(request: NextRequest) {
  const config = configuration();
  if (!config) return NextResponse.json(unavailable, { headers: { "Cache-Control": "no-store" } });
  const communityId = request.nextUrl.searchParams.get("communityId");
  if (communityId && !isUuid(communityId)) return NextResponse.json({ error: "communityId must be a UUID." }, { status: 400 });
  try {
    const response = await fetch(`${config.base}/rest/v1/rpc/community_stats`, {
      method: "POST", headers: { apikey: config.anon, Authorization: `Bearer ${config.anon}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_community_id: communityId || null }), cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) return NextResponse.json(unavailable, { headers: { "Cache-Control": "no-store" } });
    if (!response.ok) return NextResponse.json({ ...unavailable, error: "Community data is not ready. Apply supabase/community.sql." }, { status: 503 });
    const raw = await response.json() as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object" || typeof raw.name !== "string" || typeof raw.challenge !== "string") {
      return NextResponse.json(unavailable, { headers: { "Cache-Control": "no-store" } });
    }
    const result: CommunityStats = {
      name: raw.name,
      challenge: raw.challenge,
      participantCount: safeCount(raw.participant_count),
      co2SavedKg: safeNumber(raw.co2_saved_kg),
      source: "live",
    };
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ...unavailable, error: "Community data is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const config = configuration();
  if (!config) return NextResponse.json({ error: "Community persistence is not configured. Set the Supabase URL and anon key, then apply supabase/community.sql." }, { status: 503 });
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token || token === config.anon) return NextResponse.json({ error: "Sign in to join a community or log an action." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "A community action is required." }, { status: 400 });
  const data = body as { action?: unknown; communityId?: unknown; actionId?: unknown };
  if (!isCommunityAction(data.action) || typeof data.communityId !== "string" || !isUuid(data.communityId)) {
    return NextResponse.json({ error: "Provide action 'join' or 'complete_action' and a valid communityId." }, { status: 400 });
  }
  if (data.action === "complete_action" && (typeof data.actionId !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(data.actionId))) {
    return NextResponse.json({ error: "A valid actionId is required." }, { status: 400 });
  }
  if (data.action === "join" && data.actionId !== undefined) return NextResponse.json({ error: "actionId is not accepted when joining." }, { status: 400 });
  const rpc = data.action === "join" ? "community_join" : "community_record_action";
  const rpcBody = data.action === "join" ? { p_community_id: data.communityId } : { p_community_id: data.communityId, p_action_id: data.actionId };
  try {
    const response = await fetch(`${config.base}/rest/v1/rpc/${rpc}`, {
      method: "POST", headers: { apikey: config.anon, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(rpcBody), cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    const result = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (response.status === 401 || response.status === 403) return NextResponse.json({ error: "Your session is invalid or you are not a member of this community." }, { status: 403 });
    if (!response.ok) return NextResponse.json({ error: typeof result?.message === "string" ? result.message : "The community update could not be saved." }, { status: response.status >= 500 ? 503 : 400 });
    return NextResponse.json(result ?? { success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Community data is temporarily unavailable." }, { status: 503 });
  }
}

function isUuid(value: string): boolean { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function isCommunityAction(value: unknown): value is CommunityAction { return value === "join" || value === "complete_action"; }
function safeNumber(value: unknown): number | null { return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null; }
function safeCount(value: unknown): number | null { const count = safeNumber(value); return count !== null ? Math.floor(count) : null; }
