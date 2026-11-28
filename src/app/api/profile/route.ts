import { NextRequest, NextResponse } from "next/server";
import type { HouseholdProfile } from "@/lib/types";
import { validProfile } from "@/lib/services/store";
import {
  extractBearerToken,
  fetchUserHousehold,
  getAuthenticatedUser,
  getSupabaseConfig,
  type HouseholdRow,
} from "@/lib/services/supabase";

function configError() {
  return NextResponse.json(
    {
      error:
        "Server profile storage is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY; this device can continue using its local profile.",
      persisted: "unavailable",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(request: NextRequest) {
  const settings = getSupabaseConfig();
  if (!settings) return configError();
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Sign in to retrieve a server-saved profile. The local profile is still available on this device." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  try {
    const user = await getAuthenticatedUser(settings, token);
    if (!user) {
      return NextResponse.json(
        { error: "Your session is invalid or expired." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
    const result = await fetchUserHousehold(settings, token, user.id);
    if (!result.ok) {
      return NextResponse.json(
        { error: "Could not retrieve the saved profile. Check the Supabase schema and row-level security policies." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      { profile: result.profile, persisted: "supabase" },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Supabase profile retrieval failed. Check server connectivity and schema setup." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: NextRequest) {
  const settings = getSupabaseConfig();
  if (!settings) return configError();
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Sign in to save a server profile. Your profile remains saved locally on this device." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!validProfile(body)) {
    return NextResponse.json({ error: "Profile is missing required fields or has invalid values." }, { status: 400 });
  }

  try {
    const user = await getAuthenticatedUser(settings, token);
    if (!user) {
      return NextResponse.json(
        { error: "Your session is invalid or expired." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const profile = body as HouseholdProfile;
    const household = {
      owner_id: user.id,
      name: profile.name.trim(),
      city: profile.city.trim(),
      latitude: profile.latitude,
      longitude: profile.longitude,
      house_type: profile.houseType,
      cooking_fuel: profile.cookingFuel,
      commute_mode: profile.commuteMode,
      language: profile.language,
    };

    const saved = await fetch(`${settings.url}/rest/v1/households?on_conflict=owner_id`, {
      method: "POST",
      headers: {
        apikey: settings.anonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(household),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!saved.ok) {
      return NextResponse.json(
        { error: "Could not save the household profile. Check the Supabase schema and row-level security policies." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rows = (await saved.json()) as HouseholdRow[];
    const householdId = rows[0]?.id;
    if (!householdId) {
      return NextResponse.json({ error: "Supabase saved no household row." }, { status: 502 });
    }

    const deleted = await fetch(
      `${settings.url}/rest/v1/members?household_id=eq.${encodeURIComponent(householdId)}`,
      {
        method: "DELETE",
        headers: {
          apikey: settings.anonKey,
          Authorization: `Bearer ${token}`,
          Prefer: "return=minimal",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!deleted.ok) {
      return NextResponse.json(
        { error: "The household was saved, but its member list could not be updated." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    let persistedMembers = profile.members;
    if (profile.members.length) {
      const inserted = await fetch(`${settings.url}/rest/v1/members`, {
        method: "POST",
        headers: {
          apikey: settings.anonKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(
          profile.members.map((member) => ({
            household_id: householdId,
            age_group: member.ageGroup,
            vulnerability_flags: [...new Set(member.vulnerabilities)],
          }))
        ),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!inserted.ok) {
        return NextResponse.json(
          { error: "The household was saved, but its member list could not be updated." },
          { status: 502, headers: { "Cache-Control": "no-store" } }
        );
      }
      const memberRows = (await inserted.json().catch(() => [])) as {
        id: string;
        age_group: HouseholdProfile["members"][number]["ageGroup"];
        vulnerability_flags: HouseholdProfile["members"][number]["vulnerabilities"];
      }[];
      if (Array.isArray(memberRows) && memberRows.length) {
        persistedMembers = memberRows.map((m) => ({
          id: m.id,
          ageGroup: m.age_group,
          vulnerabilities: m.vulnerability_flags ?? [],
        }));
      }
    }

    return NextResponse.json(
      {
        profile: { ...profile, id: householdId, name: household.name, city: household.city, members: persistedMembers },
        persisted: "supabase",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Supabase profile save failed. Check server connectivity and schema setup." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function PUT(request: NextRequest) {
  return POST(request);
}
