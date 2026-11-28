import { NextRequest, NextResponse } from "next/server";
import type { CommunityStats } from "@/lib/types";
import { extractBearerToken, getAuthenticatedUser, getSupabaseConfig } from "@/lib/services/supabase";

type CommunityAction = "join" | "complete_action";

function unavailableStats(message?: string): CommunityStats {
  return {
    id: null,
    name: "",
    challenge: "",
    participantCount: null,
    actionCount: null,
    co2SavedKg: null,
    joined: false,
    contributedActionIds: [],
    source: "unavailable",
    ...(message ? { message } : {}),
  };
}

function mapRpcStats(raw: Record<string, unknown>): CommunityStats {
  return {
    id: typeof raw.id === "string" ? raw.id : null,
    name: typeof raw.name === "string" ? raw.name : "",
    challenge: typeof raw.challenge === "string" ? raw.challenge : "",
    participantCount: safeCount(raw.participant_count),
    actionCount: safeCount(raw.action_count),
    co2SavedKg: safeNumber(raw.co2_saved_kg),
    joined: raw.joined === true,
    contributedActionIds: Array.isArray(raw.today_contributed_actions)
      ? raw.today_contributed_actions.filter((item): item is string => typeof item === "string")
      : [],
    source: "live",
  };
}

export async function GET(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json(
      unavailableStats("Community persistence is not configured. Add Supabase credentials and apply supabase/schema.sql and supabase/community.sql."),
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  const communityId = request.nextUrl.searchParams.get("communityId");
  if (communityId && !isUuid(communityId)) {
    return NextResponse.json({ error: "communityId must be a UUID." }, { status: 400 });
  }

  let authHeader = `Bearer ${config.anonKey}`;
  if (request.headers.has("authorization")) {
    const token = extractBearerToken(request);
    if (!token) {
      return NextResponse.json({ error: "Invalid authorization token." }, { status: 401 });
    }
    const user = await getAuthenticatedUser(config, token);
    if (!user) {
      return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
    }
    authHeader = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/community_stats`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_community_id: communityId || null }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) {
      return NextResponse.json(
        unavailableStats("Community RPC not found. Apply supabase/community.sql."),
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    if (!response.ok) {
      return NextResponse.json(
        { ...unavailableStats("Community data is not ready. Apply supabase/community.sql."), error: "Community data is not ready. Apply supabase/community.sql." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
    const raw = (await response.json()) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object" || typeof raw.name !== "string" || typeof raw.challenge !== "string") {
      return NextResponse.json(
        unavailableStats("No active community challenge was found in the database."),
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(mapRpcStats(raw), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { ...unavailableStats("Community data is temporarily unavailable."), error: "Community data is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Community persistence is not configured. Set the Supabase URL and anon key, then apply supabase/community.sql." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json({ error: "Sign in to join a community or log an action." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "A community action is required." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  if ("co2SavedKg" in data || "participantCount" in data || "actionCount" in data || "exposureSaved" in data) {
    return NextResponse.json(
      { error: "Community counters and savings cannot be submitted directly by the client." },
      { status: 400 }
    );
  }

  if (!isCommunityAction(data.action) || typeof data.communityId !== "string" || !isUuid(data.communityId)) {
    return NextResponse.json({ error: "Provide action 'join' or 'complete_action' and a valid communityId." }, { status: 400 });
  }
  if (data.action === "complete_action" && (typeof data.actionId !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(data.actionId))) {
    return NextResponse.json({ error: "A valid actionId is required." }, { status: 400 });
  }
  if (data.action === "join" && data.actionId !== undefined) {
    return NextResponse.json({ error: "actionId is not accepted when joining." }, { status: 400 });
  }

  const user = await getAuthenticatedUser(config, token);
  if (!user) {
    return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
  }

  const rpc = data.action === "join" ? "community_join" : "community_record_action";
  const rpcBody =
    data.action === "join"
      ? { p_community_id: data.communityId }
      : { p_community_id: data.communityId, p_action_id: data.actionId };

  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/${rpc}`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(rpcBody),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const result = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (response.status === 401 || response.status === 403) {
      return NextResponse.json(
        { error: "Your session is invalid or you are not a member of this community." },
        { status: 403 }
      );
    }
    if (!response.ok) {
      return NextResponse.json(
        { error: typeof result?.message === "string" ? result.message : "The community update could not be saved." },
        { status: response.status >= 500 ? 503 : 400 }
      );
    }

    const mappedStats =
      result?.stats && typeof result.stats === "object"
        ? mapRpcStats(result.stats as Record<string, unknown>)
        : null;

    if (data.action === "complete_action" && result?.duplicate === true) {
      return NextResponse.json(
        {
          error: "This action was already contributed today.",
          duplicate: true,
          recorded: false,
          stats: mappedStats,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ...(result ?? { success: true }),
        stats: mappedStats,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Community data is temporarily unavailable." }, { status: 503 });
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function isCommunityAction(value: unknown): value is CommunityAction {
  return value === "join" || value === "complete_action";
}
function safeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
function safeCount(value: unknown): number | null {
  const count = safeNumber(value);
  return count !== null ? Math.floor(count) : null;
}
