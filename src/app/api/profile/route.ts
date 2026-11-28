import { NextRequest, NextResponse } from "next/server";
import type { HouseholdProfile } from "@/lib/types";
import { validProfile } from "@/lib/services/store";

type SupabaseUser = { id: string };
type HouseholdRow = {
  id: string; name: string; city: string; latitude: number; longitude: number;
  house_type: HouseholdProfile["houseType"]; cooking_fuel: HouseholdProfile["cookingFuel"];
  commute_mode: HouseholdProfile["commuteMode"]; language: HouseholdProfile["language"];
  members?: { id: string; age_group: HouseholdProfile["members"][number]["ageGroup"]; vulnerability_flags: HouseholdProfile["members"][number]["vulnerabilities"] }[];
};

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

function bearer(request: NextRequest) {
  const value = request.headers.get("authorization");
  return value?.match(/^Bearer\s+(.+)$/i)?.[1] ?? null;
}

function configError() {
  return NextResponse.json({ error: "Server profile storage is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY; this device can continue using its local profile." }, { status: 503 });
}

async function authenticatedUser(url: string, key: string, token: string): Promise<SupabaseUser | null> {
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const user = await response.json() as Partial<SupabaseUser>;
  return typeof user.id === "string" ? { id: user.id } : null;
}

function toProfile(row: HouseholdRow): HouseholdProfile {
  return {
    id: row.id, name: row.name, city: row.city, latitude: row.latitude, longitude: row.longitude,
    houseType: row.house_type, cookingFuel: row.cooking_fuel, commuteMode: row.commute_mode,
    language: row.language,
    members: (row.members ?? []).map((member) => ({ id: member.id, ageGroup: member.age_group, vulnerabilities: member.vulnerability_flags ?? [] })),
  };
}

export async function GET(request: NextRequest) {
  const settings = config();
  if (!settings) return configError();
  const token = bearer(request);
  if (!token) return NextResponse.json({ error: "Sign in to retrieve a server-saved profile. The local profile is still available on this device." }, { status: 401 });
  try {
    const user = await authenticatedUser(settings.url, settings.key, token);
    if (!user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
    const query = new URLSearchParams({
      select: "id,name,city,latitude,longitude,house_type,cooking_fuel,commute_mode,language,members(id,age_group,vulnerability_flags)",
      owner_id: `eq.${user.id}`,
      limit: "1",
    });
    const response = await fetch(`${settings.url}/rest/v1/households?${query}`, { headers: { apikey: settings.key, Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!response.ok) return NextResponse.json({ error: "Could not retrieve the saved profile. Check the Supabase schema and row-level security policies." }, { status: 502 });
    const rows = await response.json() as HouseholdRow[];
    return NextResponse.json({ profile: rows[0] ? toProfile(rows[0]) : null }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Supabase profile retrieval failed. Check server connectivity and schema setup." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const settings = config();
  if (!settings) return configError();
  const token = bearer(request);
  if (!token) return NextResponse.json({ error: "Sign in to save a server profile. Your profile remains saved locally on this device." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!validProfile(body)) return NextResponse.json({ error: "Profile is missing required fields or has invalid values." }, { status: 400 });
  try {
    const user = await authenticatedUser(settings.url, settings.key, token);
    if (!user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
    const profile = body as HouseholdProfile;
    const household = {
      owner_id: user.id, name: profile.name, city: profile.city, latitude: profile.latitude, longitude: profile.longitude,
      house_type: profile.houseType, cooking_fuel: profile.cookingFuel, commute_mode: profile.commuteMode, language: profile.language,
    };
    const saved = await fetch(`${settings.url}/rest/v1/households?on_conflict=owner_id`, {
      method: "POST", headers: { apikey: settings.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify(household), cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!saved.ok) return NextResponse.json({ error: "Could not save the household profile. Check the Supabase schema and row-level security policies." }, { status: 502 });
    const rows = await saved.json() as HouseholdRow[];
    const householdId = rows[0]?.id;
    if (!householdId) return NextResponse.json({ error: "Supabase saved no household row." }, { status: 502 });

    const deleted = await fetch(`${settings.url}/rest/v1/members?household_id=eq.${encodeURIComponent(householdId)}`, {
      method: "DELETE", headers: { apikey: settings.key, Authorization: `Bearer ${token}`, Prefer: "return=minimal" }, cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!deleted.ok) return NextResponse.json({ error: "The household was saved, but its member list could not be updated." }, { status: 502 });
    if (profile.members.length) {
      const inserted = await fetch(`${settings.url}/rest/v1/members`, {
        method: "POST", headers: { apikey: settings.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(profile.members.map((member) => ({ household_id: householdId, age_group: member.ageGroup, vulnerability_flags: member.vulnerabilities }))),
        cache: "no-store", signal: AbortSignal.timeout(8000),
      });
      if (!inserted.ok) return NextResponse.json({ error: "The household was saved, but its member list could not be updated." }, { status: 502 });
    }
    return NextResponse.json({ profile: { ...profile, id: householdId } }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Supabase profile save failed. Check server connectivity and schema setup." }, { status: 502 });
  }
}
